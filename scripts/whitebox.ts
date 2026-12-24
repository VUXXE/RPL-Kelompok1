import { basename } from 'node:path'
import { createInterface } from 'node:readline'
import { styleText } from 'node:util'
import { startVitest } from 'vitest/node'
import type { TestSuite, Vitest } from 'vitest/node'
import { DefaultReporter } from 'vitest/reporters'
import type { CoverageMap } from 'istanbul-lib-coverage'
import { units } from '../src/test/whitebox-units'
import type { UnitId } from '../src/test/whitebox-units'

const width = Math.max(20, Math.min(process.stdout.columns || 80, 82))
const color = (style: Parameters<typeof styleText>[0], text: string) =>
  process.stdout.isTTY && !process.env.NO_COLOR ? styleText(style, text) : text
const muted = (text: string) => color('dim', text)
const divider = muted('─'.repeat(width - 2))
const heading = `  ${color(['bold', 'cyan'], 'WHITE BOX')}  /  Perpustakaan Freedom`
const usage = 'pnpm test:whitebox [--demo | WB3 | TC-WB3-01]'
const reportsDirectory = 'coverage/whitebox'

class WhiteBoxReporter extends DefaultReporter {
  private cancelled = false
  private selected = new Set<UnitId>()

  override onInit(ctx: Vitest) {
    this.ctx = ctx
    this.start = performance.now()
    ctx.onCancel(() => {
      this.cancelled = true
    })
    this.log('\n' + heading)
    const separator = width >= 66 ? '  ·  ' : '\n  '
    this.log(
      muted(
        `  Vitest  ·  SQLite in-memory${separator}Jalur dan V(G) dari dokumen uji`,
      ),
    )
    this.log(divider)
  }

  override onTestSuiteResult(suite: TestSuite) {
    const tests = [...suite.children.tests()].filter((t) =>
      ['passed', 'failed'].includes(t.result().state),
    )
    if (!tests.length) return
    const id = suite.name.split(' ')[0] as UnitId
    const unit = units[id]
    this.selected.add(id)
    const passed = tests.filter((t) => t.result().state === 'passed').length
    const title = `${id}  ${unit.title}`
    const detail = `${unit.rule}  ·  V(G) ${unit.complexity}`
    const score = `${passed}/${tests.length}`
    const gap = width - title.length - detail.length - score.length - 7
    const space = gap < 2 ? '\n  ' : ' '.repeat(gap)
    this.log(
      `\n  ${color(['bold', 'cyan'], title)}${space}${muted(detail)}   ${color(passed === tests.length ? 'green' : 'red', score)}`,
    )
    for (const [index, t] of tests.entries()) {
      const [code, path, ...description] = t.name.split(' ')
      const branch = index === tests.length - 1 ? '└─' : '├─'
      const status =
        t.result().state === 'passed'
          ? color('green', 'PASS')
          : color('red', 'FAIL')
      const label = description.join(' ')
      const lineBreak = label.length + 31 > width ? '\n    ' : '  '
      this.log(
        `  ${muted(branch)} ${status}  ${code}  ${color('yellow', path.padEnd(5))}${lineBreak}${label}`,
      )
    }
  }

  // Vitest still prints its native assertion diffs and stack traces.
  protected override printTestModule() {}

  override reportTestSummary() {
    const modules = this.ctx.state.getTestModules()
    const tests = modules.flatMap((m) => [...m.children.allTests()])
    const passed = tests.filter((t) => t.result().state === 'passed').length
    const failed = tests.filter((t) => t.result().state === 'failed').length
    const count = passed + failed
    const skipped = tests.length - count
    const elapsed = ((this.end - this.start) / 1000).toFixed(2)
    const error =
      failed ||
      modules.some((m) => !m.ok()) ||
      this.ctx.state.getUnhandledErrors().length ||
      this.cancelled
    this.log('\n' + divider)
    if (!count && !error) {
      this.error(`  Kasus tidak ditemukan. Coba ${usage}`)
      process.exitCode = 1
      return
    }
    const status = error ? color('red', 'GAGAL') : color('green', 'LULUS')
    const skip = skipped ? `  ·  ${skipped} dilewati` : ''
    const time = width < 60 ? '' : `  ·  ${elapsed} s`
    this.log(
      `  ${status}   ${passed}/${count} kasus  ·  ${failed} gagal${skip}${time}`,
    )
  }

  onCoverage(coverage: unknown) {
    if (!this.selected.size) return
    // Vitest passes the Istanbul coverage map from the V8 provider.
    const map = coverage as CoverageMap
    const files = map
      .files()
      .map((file) => basename(file))
      .sort()
    if (!files.length) return
    if (this.selected.size === 1) {
      const [id] = this.selected
      this.log(
        '\n  ' + color('bold', 'Panggilan fungsi modul') + muted('  ·  V8'),
      )
      for (const file of map.files()) {
        const { fnMap, f } = map.fileCoverageFor(file)
        for (const [index, fn] of Object.entries(fnMap)) {
          if (!units[id].functions.includes(fn.name)) continue
          const hits = color(
            f[index] ? 'cyan' : 'yellow',
            (f[index] + '×').padStart(4),
          )
          this.log(
            `  ${hits}  ${(fn.name + '()').padEnd(30)}${muted(basename(file) + ':' + fn.loc.start.line)}`,
          )
        }
      }
    }
    const totals = map.getCoverageSummary()
    this.log(
      `\n  ${color('bold', 'Cakupan V8')}  ${muted(files.join('  ·  '))}`,
    )
    const metrics = {
      statements: 'Pernyataan',
      branches: 'Cabang',
      functions: 'Fungsi',
      lines: 'Baris',
    }
    const size = Math.max(4, Math.min(24, width - 39))
    for (const key of Object.keys(metrics) as Array<keyof typeof metrics>) {
      const { covered, total, pct } = totals[key]
      const fill = total ? Math.round((size * covered) / total) : 0
      const bar =
        color('cyan', '█'.repeat(fill)) + muted('░'.repeat(size - fill))
      const percent = total ? pct.toFixed(1) + '%' : '—'
      this.log(
        `  ${metrics[key].padEnd(12)}${bar}  ${percent.padStart(6)}   ${muted(`${covered}/${total}`)}`,
      )
    }
    this.log(
      '\n  ' +
        muted(`Detail per baris → ${reportsDirectory}/index.html`) +
        '\n',
    )
  }
}

async function run(filter?: string) {
  await startVitest('test', ['src/test/whitebox.test.ts'], {
    watch: false,
    testNamePattern: filter ? new RegExp(`\\b${filter}\\b`) : undefined,
    reporters: [new WhiteBoxReporter({ summary: false })],
    coverage: {
      enabled: true,
      provider: 'v8',
      include: [
        'src/server/admin.ts',
        'src/server/member.ts',
        'src/lib/csv.ts',
      ],
      reporter: ['html'],
      reportOnFailure: true,
      reportsDirectory,
    },
  })
}

async function demo() {
  console.log(`\n${heading}\n${divider}`)
  for (const [id, unit] of Object.entries(units)) {
    console.log(
      `  ${color('cyan', id)}  ${unit.title.padEnd(26)} ${muted(unit.rule)}`,
    )
  }
  console.log('\n  Enter untuk semua modul  ·  q untuk keluar\n')
  const menu = createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: '  Pilih modul [1–7] › ',
  })
  const prompt = () => {
    if (menu.terminal && !process.stdin.readableEnded) menu.prompt()
  }
  try {
    prompt()
    for await (const line of menu) {
      const input = line.trim().toUpperCase()
      if (input === 'Q') break
      const id = input.replace(/^([1-7])$/, 'WB$1')
      if (id && !Object.hasOwn(units, id)) {
        console.log('  Pilih 1–7, Enter, atau q.')
      } else {
        await run(id)
      }
      prompt()
    }
  } finally {
    menu.close()
  }
}

const args = process.argv.slice(2)
const option = args[0]?.toUpperCase()
if (!args.length) await run()
else if (args.length === 1 && option === '--DEMO') await demo()
else if (args.length === 1 && /^(WB[1-7]|TC-WB[1-7]-\d{2})$/.test(option))
  await run(option)
else {
  console.log(usage)
  if (option !== '--HELP') process.exitCode = 1
}
