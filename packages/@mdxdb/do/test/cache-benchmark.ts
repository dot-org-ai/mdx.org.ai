/**
 * Cache API Benchmark
 *
 * Tests edge-cached REST endpoints vs direct RPC.
 *
 * Usage:
 *   npx tsx test/cache-benchmark.ts [url]
 */

const WORKER_URL = process.argv[2] || 'https://mdxdb-do.dotdo.workers.dev'

interface Stats {
  avg: number
  p50: number
  p95: number
  min: number
  max: number
}

function calculateStats(times: number[]): Stats {
  const sorted = [...times].sort((a, b) => a - b)
  return {
    avg: times.reduce((a, b) => a + b, 0) / times.length,
    min: Math.min(...times),
    max: Math.max(...times),
    p50: sorted[Math.floor(sorted.length * 0.5)]!,
    p95: sorted[Math.floor(sorted.length * 0.95)]!,
  }
}

async function benchmarkEndpoint(
  name: string,
  url: string,
  iterations: number
): Promise<{ name: string; stats: Stats; cacheHits: number }> {
  const times: number[] = []
  let cacheHits = 0

  // Warmup
  for (let i = 0; i < 3; i++) {
    await fetch(url)
  }

  // Measure
  for (let i = 0; i < iterations; i++) {
    const start = performance.now()
    const res = await fetch(url)
    times.push(performance.now() - start)

    if (res.headers.get('cf-cache-status') === 'HIT') {
      cacheHits++
    }
    await res.text() // consume body
  }

  return { name, stats: calculateStats(times), cacheHits }
}

async function benchmarkRPC(
  name: string,
  method: string,
  iterations: number
): Promise<{ name: string; stats: Stats }> {
  const times: number[] = []

  // Warmup
  for (let i = 0; i < 3; i++) {
    await fetch(WORKER_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify([{ method, params: [] }]),
    })
  }

  // Measure
  for (let i = 0; i < iterations; i++) {
    const start = performance.now()
    await fetch(WORKER_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify([{ method, params: [] }]),
    })
    times.push(performance.now() - start)
  }

  return { name, stats: calculateStats(times) }
}

async function main() {
  console.log(`\n📊 Cache API Benchmark: ${WORKER_URL}`)
  console.log('='.repeat(60))

  const iterations = 20

  // Benchmark cached REST endpoints
  console.log('\n📦 Cached REST Endpoints (GET with Cache API)')
  console.log('-'.repeat(60))

  const statsCache = await benchmarkEndpoint('GET /stats', `${WORKER_URL}/stats`, iterations)
  console.log(`  ${statsCache.name}:`)
  console.log(`    P50: ${statsCache.stats.p50.toFixed(1)}ms  P95: ${statsCache.stats.p95.toFixed(1)}ms`)
  console.log(`    Cache hits: ${statsCache.cacheHits}/${iterations} (${(statsCache.cacheHits/iterations*100).toFixed(0)}%)`)

  const listCache = await benchmarkEndpoint('GET /list?type=Occupation', `${WORKER_URL}/list?type=Occupation&limit=100`, iterations)
  console.log(`  ${listCache.name}:`)
  console.log(`    P50: ${listCache.stats.p50.toFixed(1)}ms  P95: ${listCache.stats.p95.toFixed(1)}ms`)
  console.log(`    Cache hits: ${listCache.cacheHits}/${iterations} (${(listCache.cacheHits/iterations*100).toFixed(0)}%)`)

  // Benchmark direct RPC
  console.log('\n🔌 Direct RPC Endpoints (POST, no cache)')
  console.log('-'.repeat(60))

  const statsRPC = await benchmarkRPC('POST stats()', 'stats', iterations)
  console.log(`  ${statsRPC.name}:`)
  console.log(`    P50: ${statsRPC.stats.p50.toFixed(1)}ms  P95: ${statsRPC.stats.p95.toFixed(1)}ms`)

  const listRPC = await benchmarkRPC('POST list()', 'list', iterations)
  console.log(`  ${listRPC.name}:`)
  console.log(`    P50: ${listRPC.stats.p50.toFixed(1)}ms  P95: ${listRPC.stats.p95.toFixed(1)}ms`)

  // Summary
  console.log('\n' + '='.repeat(60))
  console.log('SUMMARY')
  console.log('='.repeat(60))
  console.log(`
  Operation          Cached GET    Direct RPC    Speedup
  ${'-'.repeat(55)}
  stats()            ${statsCache.stats.p50.toFixed(1).padStart(7)}ms    ${statsRPC.stats.p50.toFixed(1).padStart(7)}ms     ${(statsRPC.stats.p50 / statsCache.stats.p50).toFixed(1)}x
  list()             ${listCache.stats.p50.toFixed(1).padStart(7)}ms    ${listRPC.stats.p50.toFixed(1).padStart(7)}ms     ${(listRPC.stats.p50 / listCache.stats.p50).toFixed(1)}x

  Note: Cache hits avoid DO entirely. On cache miss, latency ≈ RPC.
  `)
}

main().catch(console.error)
