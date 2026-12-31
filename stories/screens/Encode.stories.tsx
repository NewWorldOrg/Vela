import type { Meta, StoryObj } from '@storybook/nextjs'
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test'

import {
  AUTO_RUN_AS_DEPLOYED,
  autoRunWhoseQualitySays,
  AUTO_RUN_BEING_MEASURED,
  AUTO_RUN_MEASURED,
  AUTO_RUN_NOTHING_HERE_CAN_ENCODE,
  AUTO_RUN_WAITING_TO_BE_MEASURED,
  AUTO_RUN_WHOSE_MEASUREMENT_FAILED,
  AUTO_RUN_WITH_NOTHING_TO_MEASURE_WITH,
  AUTO_RUN_SLOWER_THAN_THE_RECORDING,
  AUTO_RUN_WITH_A_BACKLOG,
  AUTO_RUN_WITH_A_BACKLOG_AND_A_FAILED_MEASUREMENT,
  AUTO_RUN_WITH_A_BACKLOG_AND_NOWHERE_TO_MEASURE,
  AUTO_RUN_NAMING_A_ROOT_THAT_IS_GONE,
  AUTO_RUN_ON_THE_CARD,
  AUTO_RUN_ON_THE_PROCESSOR,
  AUTO_RUN_WITH_NO_ROOT,
  AUTO_RUN_WITH_TWO_ROOTS,
  AUTO_RUN_WITHOUT_A_CARD,
  AUTO_RUN_SETTLED,
  CANCELLED_JOB,
  COMPLETED_JOB,
  EMPTY_ENCODE_SCREEN,
  ENCODE_SCREEN,
  FAILED_FOR_ROOM_JOB,
  FAILED_JOB,
  FAILED_JOBS,
  FAILED_JOBS_SCREEN,
  FAILED_WITHOUT_A_SOURCE_JOB,
  GIVEN_UP_AS_INTERRUPTED_JOB,
  MORE_JOBS_THAN_FIT,
  QUEUED_JOB,
  REMADE_JOB,
  REMAKING_JOB,
  REPLACED_JOB,
  RERUN_ONE_OF_THREE,
  RUNNING_JOB,
  rerunAll,
  SPELLS_NONE,
  SPELLS_TOO_FEW,
  STALLED_JOB,
  STILL_LARGER_JOB,
  jobsPage,
  screenWith,
} from '@/repository/encode.fixtures'
import { type EncodeFailure, FAILURE_LABEL } from '@/repository/encode-terms'
import type {
  EncodeAutoRun,
  EncodeJob,
  EncodeSettingsDraft,
} from '@/repository/encode'
import type { EncodeActions } from '@/components/encode/encode-view'
import { afterTheArrival } from '@/stories/after-the-arrival'
import { EncodeView } from '@/components/encode/encode-view'
import {
  cellOf,
  rowsOfTheTableHeaded,
  saysItWithoutAnEdge,
  tipIn,
} from '@/stories/pills-in-a-column'
import { scrollsInsideWithItsHeaderHeld } from '@/stories/scrolls-inside'
import { inTheSettings } from '@/stories/frames'
import {
  FROM_600,
  laysRowsAsATable,
  laysRowsAsCards,
  PHONE,
} from '@/stories/rows-as-cards'
import { saying } from '@/stories/saying'

const callOff = fn(async () => ({ state: 'ok' }) as const)

const rerun = fn<EncodeActions['onRerun']>(async () => ({
  state: 'ok',
  items: [],
}))

const rerunOneOfThree = fn<EncodeActions['onRerun']>(async () => ({
  state: 'ok',
  items: RERUN_ONE_OF_THREE,
}))

const rerunEveryOne = fn<EncodeActions['onRerun']>(async (ids) => ({
  state: 'ok',
  items: rerunAll(FAILED_JOBS.filter((job) => ids.includes(job.id))),
}))

const RERUN_REFUSED =
  '選んだジョブを再実行できませんでした。時間をおいてからもう一度お試しください。'

const rerunRefused = fn<EncodeActions['onRerun']>(async () => ({
  state: 'rejected',
  message: RERUN_REFUSED,
}))

const settle = fn<EncodeActions['onSettle']>(async () => ({
  state: 'ok',
}))

const measureAgain = fn<EncodeActions['onMeasureAgain']>(async () => ({
  state: 'ok' as const,
}))

const ACTIONS: EncodeActions = {
  onCallOff: callOff,
  onRerun: rerun,
  onSettle: settle,
  onMeasureAgain: measureAgain,
}

const AS_DEPLOYED: EncodeSettingsDraft = {
  automatically: true,
  mostCores: 2,
}

const JOB_STATE_COLUMN = 1

const JOB_REASON_COLUMN = 2

const STARTED_COLUMN = 5

const meta = {
  title: 'Screens/設定/録る/エンコード',
  component: EncodeView,
  parameters: {
    nextjs: {
      appDirectory: true,
      navigation: { pathname: '/settings/encode' },
    },
    layout: 'fullscreen',
  },
  args: { screen: ENCODE_SCREEN, actions: ACTIONS },
  decorators: [inTheSettings],
} satisfies Meta<typeof EncodeView>

export default meta
type Story = StoryObj<typeof meta>

async function counts(
  canvas: ReturnType<typeof within>,
  waiting: number,
  failed: number,
) {
  await expect(canvas.getByText(`待機 ${waiting} 件`)).toBeVisible()
  await expect(canvas.getByText(`失敗 ${failed} 件`)).toBeVisible()
}

function spellsLine(canvasElement: HTMLElement) {
  const line = canvasElement.querySelector<HTMLElement>(
    '[data-slot="recent-spells"]',
  )

  if (!line) {
    throw new Error('the recent spells are not on the screen')
  }

  return within(line)
}

function settingsPanel(canvasElement: HTMLElement) {
  const panel = canvasElement.querySelector<HTMLElement>(
    '[data-slot="encode-settings"]',
  )

  if (!panel) {
    throw new Error('the settings panel is not on the screen')
  }

  return within(panel)
}

function runningCard(canvasElement: HTMLElement) {
  const card = canvasElement.querySelector<HTMLElement>(
    '[data-slot="running-job"]',
  )

  if (!card) {
    throw new Error('the running job is not on the screen')
  }

  return within(card)
}

export const 通常: Story = {
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    const canvas = within(canvasElement)

    const jobs = within(canvas.getAllByRole('table')[0])

    await expect(canvas.getByText('ジョブの状況')).toBeVisible()
    await expect(jobs.getAllByRole('button', { name: '中止' })).toHaveLength(2)
    await expect(jobs.getByText('録画削除済み')).toBeVisible()
    await counts(canvas, 1, 1)
  },
}

export const 空の状態: Story = {
  args: { screen: EMPTY_ENCODE_SCREEN },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(canvas.getByText('ジョブの履歴がありません')).toBeVisible()
    await counts(canvas, 0, 0)
  },
}

export const 待機中: Story = {
  args: { screen: screenWith(QUEUED_JOB) },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    callOff.mockClear()

    const canvas = within(canvasElement)

    const jobs = within(canvas.getAllByRole('table')[0])

    await expect(jobs.getByText('待機中')).toBeVisible()
    await counts(canvas, 1, 0)

    await userEvent.click(jobs.getByRole('button', { name: '中止' }))

    await waitFor(() => expect(callOff).toHaveBeenCalledWith('job-q'))
    await expect(screen.queryByRole('alertdialog')).toBeNull()
  },
}

export const 実行中: Story = {
  args: { screen: screenWith(RUNNING_JOB) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      canvas.getByRole('progressbar', { name: 'エンコードの進捗' }),
    ).toHaveAttribute('aria-valuenow', '42')
    await expect(canvas.getAllByText('残り 10:23').length).toBeGreaterThan(0)
    await expect(
      within(canvas.getAllByRole('table')[0]).getByRole('button', {
        name: '中止',
      }),
    ).toBeEnabled()
    await expect(
      runningCard(canvasElement).getByRole('button', { name: '中止' }),
    ).toBeEnabled()
    await expect(
      runningCard(canvasElement).getByRole('button', { name: '中止' }),
    ).toHaveAttribute('data-variant', 'danger')
    await counts(canvas, 0, 0)
  },
}

export const 実行中の中止を確かめる: Story = {
  args: { screen: screenWith(RUNNING_JOB) },
  play: async ({ canvasElement }) => {
    callOff.mockClear()

    await userEvent.click(
      runningCard(canvasElement).getByRole('button', { name: '中止' }),
    )

    const dialog = await screen.findByRole('alertdialog', {
      name: 'このエンコードを中止します',
    })

    await afterTheArrival(canvasElement)

    await expect(
      within(dialog).getByText('のエンコードを途中で止めます。', {
        exact: false,
      }),
    ).toBeVisible()
    await expect(within(dialog).getByText('週末キッチンの手帖')).toBeVisible()
    await expect(callOff).not.toHaveBeenCalled()
  },
}

export const 実行中を中止する: Story = {
  args: { screen: screenWith(RUNNING_JOB) },
  play: async ({ canvasElement }) => {
    callOff.mockClear()

    const jobs = within(within(canvasElement).getAllByRole('table')[0])

    await userEvent.click(jobs.getByRole('button', { name: '中止' }))

    const dialog = await screen.findByRole('alertdialog', {
      name: 'このエンコードを中止します',
    })

    await afterTheArrival(canvasElement)

    await userEvent.click(
      within(dialog).getByRole('button', { name: '中止する' }),
    )

    await waitFor(() => expect(callOff).toHaveBeenCalledWith('job-r'))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  },
}

export const 実行中の中止を断られる: Story = {
  args: {
    screen: screenWith(RUNNING_JOB),
    actions: {
      ...ACTIONS,
      onCallOff: async () =>
        ({
          state: 'rejected',
          message: 'このジョブはすでに終わっているため、中止できませんでした。',
        }) as const,
    },
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(
      runningCard(canvasElement).getByRole('button', { name: '中止' }),
    )

    const dialog = await screen.findByRole('alertdialog', {
      name: 'このエンコードを中止します',
    })

    await afterTheArrival(canvasElement)

    await userEvent.click(
      within(dialog).getByRole('button', { name: '中止する' }),
    )

    await expect(
      await within(dialog).findByText(
        saying('このジョブはすでに終わっているため、中止できませんでした。'),
      ),
    ).toBeVisible()
  },
}

export const 中止が入れ違う: Story = {
  args: {
    screen: screenWith(RUNNING_JOB),
    actions: {
      ...ACTIONS,
      onCallOff: async () =>
        ({
          state: 'rejected',
          message:
            'このジョブは中止の途中で状態が変わったため、中止できませんでした。',
        }) as const,
    },
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(
      runningCard(canvasElement).getByRole('button', { name: '中止' }),
    )

    const dialog = await screen.findByRole('alertdialog', {
      name: 'このエンコードを中止します',
    })

    await afterTheArrival(canvasElement)

    await userEvent.click(
      within(dialog).getByRole('button', { name: '中止する' }),
    )

    await expect(
      await within(dialog).findByText(
        saying(
          'このジョブは中止の途中で状態が変わったため、中止できませんでした。',
        ),
      ),
    ).toBeVisible()
  },
}

export const 停滞: Story = {
  args: { screen: screenWith(STALLED_JOB) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(canvas.getAllByText('停滞').length).toBeGreaterThan(0)
    await expect(
      canvas.getAllByText('停滞 12 分 34 秒').length,
    ).toBeGreaterThan(0)
    await expect(
      canvas.getAllByText('GPU に到達できない').length,
    ).toBeGreaterThan(0)
  },
}

async function reasonOnTheFace(
  row: HTMLElement,
  reason: string,
): Promise<void> {
  const said = within(cellOf(row, JOB_REASON_COLUMN)).getByText(reason)
  const cell = cellOf(row, JOB_REASON_COLUMN).getBoundingClientRect()

  await expect(said).toBeVisible()
  await expect(said.getClientRects()).toHaveLength(1)
  await expect(said.getBoundingClientRect().right).toBeLessThanOrEqual(
    cell.right,
  )
  await expect(cellOf(row, JOB_STATE_COLUMN)).not.toHaveTextContent(reason)
}

export const 失敗: Story = {
  args: { screen: screenWith(FAILED_JOB) },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    const canvas = within(canvasElement)

    const jobs = within(canvas.getAllByRole('table')[0])

    await expect(jobs.getByText('失敗')).toBeVisible()
    const failed = rowsOfTheTableHeaded(canvasElement, '番組')[0]

    await expect(jobs.getByRole('columnheader', { name: '理由' })).toBeVisible()
    await reasonOnTheFace(failed, 'ffmpeg 非0終了')

    const said = await tipIn(cellOf(failed, JOB_STATE_COLUMN))

    await expect(said).toHaveTextContent('2 回目')
    await expect(said).not.toHaveTextContent('ffmpeg 非0終了')
    await counts(canvas, 0, 1)
  },
}

export const 完了: Story = {
  args: { screen: screenWith(COMPLETED_JOB) },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    const canvas = within(canvasElement)

    const jobs = within(canvas.getAllByRole('table')[0])

    await expect(jobs.getByText('完了')).toBeVisible()
    await expect(jobs.getByText('100%')).toBeVisible()
    await expect(
      cellOf(rowsOfTheTableHeaded(canvasElement, '番組')[0], JOB_REASON_COLUMN)
        .textContent,
    ).toBe('—')
  },
}

export const 置き換え済み: Story = {
  args: {
    screen: {
      ...screenWith(COMPLETED_JOB),
      jobs: jobsPage([COMPLETED_JOB, REPLACED_JOB]),
    },
  },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const [standing, replaced] = rowsOfTheTableHeaded(canvasElement, '番組')

    await expect(
      within(cellOf(standing, JOB_STATE_COLUMN)).getByText('完了'),
    ).toBeVisible()
    await expect(
      within(cellOf(replaced, JOB_STATE_COLUMN)).getByText('置換済み'),
    ).toBeVisible()
    await expect(
      within(cellOf(replaced, JOB_STATE_COLUMN)).queryByText('完了'),
    ).toBeNull()

    const said = await tipIn(cellOf(replaced, JOB_STATE_COLUMN))

    await expect(said).toHaveTextContent(/^置き換え済み/)
    await expect(said).toHaveTextContent('置き換え 08/08(土) 20:19')
  },
}

export const 作り直し中: Story = {
  args: { screen: screenWith(REMAKING_JOB) },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const running = canvasElement.querySelector<HTMLElement>(
      '[data-slot="running-job"]',
    )

    if (!running) {
      throw new Error('the running job is not on the screen')
    }

    await expect(
      within(running).getByText('元より大きいため作り直し'),
    ).toBeVisible()
    await expect(within(running).getByText('18%')).toBeVisible()
  },
}

export const 作り直した: Story = {
  args: {
    screen: {
      ...screenWith(REMADE_JOB),
      jobs: jobsPage([REMADE_JOB, STILL_LARGER_JOB, COMPLETED_JOB]),
    },
  },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const [remade, stillLarger, once] = rowsOfTheTableHeaded(
      canvasElement,
      '番組',
    )

    await expect(
      within(cellOf(remade, JOB_STATE_COLUMN)).getByText('完了'),
    ).toBeVisible()
    await expect(
      await tipIn(cellOf(remade, JOB_STATE_COLUMN)),
    ).toHaveTextContent('元より大きいため作り直し')
    await expect(
      await tipIn(cellOf(stillLarger, JOB_STATE_COLUMN)),
    ).toHaveTextContent('作り直しても元より大きい')
    await expect(
      within(cellOf(once, JOB_STATE_COLUMN)).getByText('完了'),
    ).toBeVisible()
  },
}

export const 中止: Story = {
  args: { screen: screenWith(CANCELLED_JOB) },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    const canvas = within(canvasElement)

    const jobs = within(canvas.getAllByRole('table')[0])

    await expect(jobs.getByText('中止')).toBeVisible()
    await expect(jobs.getByText('録画削除済み')).toBeVisible()
    await expect(jobs.queryByRole('button', { name: '中止' })).toBeNull()
  },
}

export const 失敗だけに絞る: Story = {
  args: {
    screen: {
      ...ENCODE_SCREEN,
      jobs: jobsPage([FAILED_JOB], { status: 'failed' }),
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      canvas.getByRole('button', { name: '失敗', pressed: true }),
    ).toBeVisible()
    await expect(canvas.getByText(/該当/)).toBeVisible()
  },
}

export const 条件に合うジョブがない: Story = {
  args: {
    screen: {
      ...ENCODE_SCREEN,
      jobs: jobsPage([], { status: 'cancelled' }),
    },
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText('条件に合うジョブがありません'),
    ).toBeVisible()
  },
}

export const 収まらないほどのジョブ: Story = {
  args: { screen: MORE_JOBS_THAN_FIT },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await scrollsInsideWithItsHeaderHeld(canvasElement, '番組')
    await expect(
      canvas.getByRole('button', { name: '2 ページ目' }),
    ).toHaveAttribute('aria-current', 'page')
  },
}

const SETTINGS_BESIDE_PX = 212

const WHERE_THE_MENU_GROWS_WIDE_PX = 1366

const A_CLASSIC_SCROLLBAR_PX = 17

export const メニューが広がる幅でも横にはみ出さないジョブ表: Story = {
  args: { screen: FAILED_JOBS_SCREEN },
  parameters: {
    screen: { width: WHERE_THE_MENU_GROWS_WIDE_PX, height: 1000 },
  },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const rows = rowsOfTheTableHeaded(canvasElement, '番組')
    const box = rows[0].closest('[data-slot="table-container"]')
    const table = rows[0].closest('table')

    if (!box || !table) {
      throw new Error('the job table has no container')
    }

    await expect(box.scrollWidth).toBeLessThanOrEqual(box.clientWidth)
    await expect(
      Number.parseFloat(getComputedStyle(table).minWidth),
    ).toBeLessThanOrEqual(box.clientWidth - A_CLASSIC_SCROLLBAR_PX)
  },
}

export const 設定の枠に収まるジョブ表: Story = {
  args: { screen: MORE_JOBS_THAN_FIT },
  parameters: { screen: { width: 1182 + SETTINGS_BESIDE_PX, height: 1000 } },
  play: async ({ canvasElement }) => {
    const rows = rowsOfTheTableHeaded(canvasElement, '番組')
    const box = rows[0].closest('[data-slot="table-container"]')

    if (!box) {
      throw new Error('the job table has no container')
    }

    await expect(box.scrollWidth).toBeLessThanOrEqual(box.clientWidth)
    await expect(
      within(canvasElement).queryByRole('columnheader', { name: '登録' }),
    ).toBeNull()

    const started = cellOf(rows[0], STARTED_COLUMN)

    await expect(await tipIn(started)).toHaveTextContent(/^登録 /)

    for (const gone of ['プロファイル', '保存先', '終了', '作成']) {
      await expect(
        within(canvasElement).queryByRole('columnheader', { name: gone }),
      ).toBeNull()
    }

    await expect(
      started.querySelector('[data-slot="job-ended"]'),
    ).toHaveTextContent(/^終了 /)
    await expect(
      cellOf(rows[0], 0).querySelector('[data-slot="job-made"]'),
    ).toHaveTextContent(/^H\.265$/)
  },
}

export const 所要の平均: Story = {
  play: async ({ canvasElement }) => {
    const spells = spellsLine(canvasElement)

    await expect(spells.getByText('最近の所要時間')).toBeVisible()
    await expect(spells.getByText('完了 5 件の平均')).toBeVisible()
    await expect(spells.getByText('25:23')).toBeVisible()
    await expect(spells.queryByText(/直近 20 本まで/)).toBeNull()
    await expect(
      spells.getByText('2026/08/07 23:13 〜 2026/08/10 22:49'),
    ).toBeVisible()
  },
}

export const 所要がまだ言えない: Story = {
  args: { screen: { ...ENCODE_SCREEN, spells: SPELLS_TOO_FEW } },
  play: async ({ canvasElement }) => {
    const spells = spellsLine(canvasElement)

    await expect(
      spells.getByText(saying('完了 2 件。まだ 3 件に届いていません')),
    ).toBeVisible()
  },
}

export const 完了したジョブがない: Story = {
  args: { screen: { ...ENCODE_SCREEN, spells: SPELLS_NONE } },
  play: async ({ canvasElement }) => {
    const spells = spellsLine(canvasElement)

    await expect(
      spells.getByText(saying('完了 0 件。まだ 3 件に届いていません')),
    ).toBeVisible()
    await expect(spells.queryByText(/〜/)).toBeNull()
  },
}

export const 自動実行は既定のまま: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(canvas.getByRole('switch', { name: '自動実行' })).toBeChecked()
    await expect(canvas.getByText('既定のまま')).toBeVisible()

    const cores = canvas.getByRole('combobox', { name: '使用コア数の上限' })

    await expect(cores).toHaveTextContent('2')
    await expect(canvas.getByText('既定 2')).toBeVisible()

    await userEvent.click(cores)

    const listbox = await screen.findByRole('listbox')

    await afterTheArrival(canvasElement)

    await expect(within(listbox).getAllByRole('option')).toHaveLength(
      AUTO_RUN_AS_DEPLOYED.coresThisMachineHas,
    )
    await expect(
      within(listbox).getByRole('option', { name: '6' }),
    ).toBeVisible()

    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
  },
}

export const 自動実行が設定済み: Story = {
  args: { screen: { ...ENCODE_SCREEN, autoRun: AUTO_RUN_SETTLED } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      canvas.getByRole('switch', { name: '自動実行' }),
    ).not.toBeChecked()
    await expect(
      canvas.getByRole('combobox', { name: '使用コア数の上限' }),
    ).toHaveTextContent('4')
    await expect(canvas.queryByText(/更新$/)).toBeNull()
    await expect(canvas.queryByText('既定のまま')).toBeNull()
    await expect(canvas.queryByText('既定 4')).toBeNull()

    const panel = settingsPanel(canvasElement)

    await expect(panel.queryByText('対象')).toBeNull()
    await expect(panel.queryByText('完全・尻切れ')).toBeNull()
  },
}

function withAutoRun(autoRun: EncodeAutoRun) {
  return { screen: { ...ENCODE_SCREEN, autoRun } }
}

async function choose(
  canvasElement: HTMLElement,
  field: string,
  option: string,
): Promise<void> {
  await userEvent.click(
    within(canvasElement).getByRole('combobox', { name: field }),
  )

  const listbox = await screen.findByRole('listbox')

  await afterTheArrival(canvasElement)
  await userEvent.click(within(listbox).getByRole('option', { name: option }))
}

async function optionsOf(
  canvasElement: HTMLElement,
  field: string,
): Promise<HTMLElement[]> {
  await userEvent.click(
    within(canvasElement).getByRole('combobox', { name: field }),
  )

  const listbox = await screen.findByRole('listbox')

  await afterTheArrival(canvasElement)

  return within(listbox).getAllByRole('option')
}

async function closeTheList(): Promise<void> {
  await userEvent.keyboard('{Escape}')
  await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
}

function slotIn(canvasElement: HTMLElement, slot: string): HTMLElement {
  const found = canvasElement.querySelector<HTMLElement>(
    `[data-slot="${slot}"]`,
  )

  if (!found) {
    throw new Error(`nothing on the screen fills the slot ${slot}`)
  }

  return found
}

export const 設定は一組: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const panel = settingsPanel(canvasElement)
    const section = slotIn(canvasElement, 'encode-settings').closest('section')

    if (!section) {
      throw new Error('the settings panel stands in no section')
    }

    await expect(
      within(section).getByRole('heading', { name: '設定' }),
    ).toBeVisible()
    await expect(panel.getByRole('switch', { name: '自動実行' })).toBeChecked()

    for (const [field, value] of [
      ['コーデック', 'H.265'],
      ['エンコーダ', '自動'],
      ['解像度', 'ソースのまま'],
      ['フレームレート', '60p'],
      ['使用コア数の上限', '2'],
    ]) {
      await expect(
        panel.getByRole('combobox', { name: field }),
      ).toHaveTextContent(value)
    }

    await expect(panel.queryByRole('combobox', { name: '保存先' })).toBeNull()
    await expect(panel.getByText('保存先')).toBeVisible()
    await expect(slotIn(canvasElement, 'where-artefacts-go')).toHaveTextContent(
      'encodes',
    )
    await expect(slotIn(canvasElement, 'quality-standing')).toHaveTextContent(
      /^既定$/,
    )
    await expect(slotIn(canvasElement, 'quality-value')).toHaveTextContent(
      /^QP 26$/,
    )

    for (const gone of ['プロファイル', 'インタレース解除', '置き場所']) {
      await expect(canvas.queryByText(gone)).toBeNull()
    }

    await expect(
      canvas.queryByRole('button', { name: /追加|変更|撤去/ }),
    ).toBeNull()
  },
}

export const GPUが無い機械: Story = {
  name: 'GPU が無い機械',
  args: withAutoRun(AUTO_RUN_WITHOUT_A_CARD),
  play: async ({ canvasElement }) => {
    const panel = settingsPanel(canvasElement)

    await expect(
      panel.getByRole('combobox', { name: 'コーデック' }),
    ).toHaveTextContent('H.264')
    await expect(slotIn(canvasElement, 'encode-quality')).toHaveTextContent(
      /^既定CRF 20$/,
    )
    await expect(
      settingsPanel(canvasElement).queryByRole('button', { name: '再測定' }),
    ).toBeNull()

    const codecs = await optionsOf(canvasElement, 'コーデック')

    await expect(codecs.map((one) => one.textContent)).toEqual([
      'H.264',
      'H.265',
    ])
    await expect(codecs[0]).not.toHaveAttribute('aria-disabled', 'true')
    await expect(codecs[1]).toHaveAttribute('aria-disabled', 'true')
    await closeTheList()

    const encoders = await optionsOf(canvasElement, 'エンコーダ')

    await expect(encoders.map((one) => one.textContent)).toEqual([
      '自動',
      'ソフトウェア',
    ])
    await closeTheList()
  },
}

export const 出力ルートが2つ: Story = {
  name: '出力ルートが 2 つ',
  args: withAutoRun(AUTO_RUN_WITH_TWO_ROOTS),
  play: async ({ canvasElement }) => {
    settle.mockClear()

    await expect(
      settingsPanel(canvasElement).getByRole('combobox', { name: '保存先' }),
    ).toHaveTextContent('encodes')

    await choose(canvasElement, '保存先', 'archive')

    await waitFor(() =>
      expect(settle).toHaveBeenCalledWith({
        ...AS_DEPLOYED,
        outputRoot: 'archive',
      }),
    )
  },
}

export const ソフトウェアで作る設定: Story = {
  args: withAutoRun(AUTO_RUN_ON_THE_PROCESSOR),
  play: async ({ canvasElement }) => {
    await expect(
      settingsPanel(canvasElement).getByRole('combobox', {
        name: 'エンコーダ',
      }),
    ).toHaveTextContent('ソフトウェア')
    await expect(slotIn(canvasElement, 'encode-quality')).toHaveTextContent(
      /^既定CRF 20$/,
    )
    await expect(
      settingsPanel(canvasElement).queryByRole('button', { name: '再測定' }),
    ).toBeNull()

    const codecs = await optionsOf(canvasElement, 'コーデック')

    await expect(codecs[0]).not.toHaveAttribute('aria-disabled', 'true')
    await expect(codecs[1]).toHaveAttribute('aria-disabled', 'true')
    await closeTheList()
  },
}

export const GPUで作る設定: Story = {
  name: 'GPU で作る設定',
  args: withAutoRun(AUTO_RUN_ON_THE_CARD),
  play: async ({ canvasElement }) => {
    await expect(
      settingsPanel(canvasElement).getByRole('combobox', {
        name: 'エンコーダ',
      }),
    ).toHaveTextContent('NVENC')
    await expect(slotIn(canvasElement, 'quality-standing')).toHaveTextContent(
      /^既定$/,
    )
    await expect(slotIn(canvasElement, 'quality-value')).toHaveTextContent(
      /^QP 26$/,
    )

    const encoders = await optionsOf(canvasElement, 'エンコーダ')

    await expect(encoders.map((one) => one.textContent)).toEqual([
      '自動',
      'ソフトウェア',
      'NVENC',
    ])
    for (const encoder of encoders) {
      await expect(encoder).not.toHaveAttribute('aria-disabled', 'true')
    }

    await closeTheList()
  },
}

export const 保存先に置けなくなったルートが残っている: Story = {
  args: withAutoRun(AUTO_RUN_NAMING_A_ROOT_THAT_IS_GONE),
  play: async ({ canvasElement }) => {
    settle.mockClear()

    const panel = settingsPanel(canvasElement)

    await expect(panel.getByText('未定義')).toBeVisible()
    await expect(
      panel.getByRole('combobox', { name: '保存先' }),
    ).not.toHaveTextContent('shelf')

    await choose(canvasElement, '解像度', '1280×720(HD)')
    await waitFor(() =>
      expect(settle).toHaveBeenLastCalledWith({
        ...AS_DEPLOYED,
        resolution: 'hd',
      }),
    )
    await closeTheList()

    await choose(canvasElement, '保存先', 'encodes')
    await waitFor(() =>
      expect(settle).toHaveBeenLastCalledWith({
        ...AS_DEPLOYED,
        outputRoot: 'encodes',
      }),
    )
  },
}

export const 自動のエンコーダは使うものを横に出す: Story = {
  play: async ({ canvasElement }) => {
    await expect(slotIn(canvasElement, 'encoder-in-use')).toHaveTextContent(
      /^NVENC$/,
    )
    await expect(
      settingsPanel(canvasElement).getByRole('button', { name: '再測定' }),
    ).toBeVisible()
  },
}

export const エンコーダを選んであるときは横に出さない: Story = {
  args: withAutoRun(AUTO_RUN_ON_THE_CARD),
  play: async ({ canvasElement }) => {
    await expect(
      canvasElement.querySelector('[data-slot="encoder-in-use"]'),
    ).toBeNull()
  },
}

export const 使えるエンコーダが無い: Story = {
  args: withAutoRun(AUTO_RUN_NOTHING_HERE_CAN_ENCODE),
  play: async ({ canvasElement }) => {
    await expect(
      canvasElement.querySelector('[data-slot="encoder-in-use"]'),
    ).toBeNull()
    await expect(slotIn(canvasElement, 'encode-quality')).toHaveTextContent(
      /^—$/,
    )
    await expect(
      settingsPanel(canvasElement).queryByRole('button', { name: '再測定' }),
    ).toBeNull()
  },
}

export const 画質を測ってある: Story = {
  args: withAutoRun(AUTO_RUN_MEASURED),
  play: async ({ canvasElement }) => {
    await expect(slotIn(canvasElement, 'quality-standing')).toHaveTextContent(
      /^2026\/08\/09 03:12 測定$/,
    )
    await expect(slotIn(canvasElement, 'quality-value')).toHaveTextContent(
      /^QP 26$/,
    )
    await expect(
      settingsPanel(canvasElement).getByRole('button', { name: '再測定' }),
    ).not.toHaveAttribute('aria-disabled', 'true')
  },
}

export const 画質の測定を待っている: Story = {
  args: withAutoRun(AUTO_RUN_WAITING_TO_BE_MEASURED),
  play: async ({ canvasElement }) => {
    measureAgain.mockClear()

    await expect(slotIn(canvasElement, 'quality-standing')).toHaveTextContent(
      /^待機中$/,
    )

    const again = settingsPanel(canvasElement).getByRole('button', {
      name: '再測定',
    })

    await expect(again).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(again)
    await expect(measureAgain).not.toHaveBeenCalled()
  },
}

export const 画質を測っている: Story = {
  args: withAutoRun(AUTO_RUN_BEING_MEASURED),
  play: async ({ canvasElement }) => {
    await expect(slotIn(canvasElement, 'quality-standing')).toHaveTextContent(
      /^測定中$/,
    )
    await expect(
      settingsPanel(canvasElement).getByRole('button', { name: '再測定' }),
    ).toHaveAttribute('aria-disabled', 'true')
  },
}

export const 画質の測定の失敗: Story = {
  args: withAutoRun(AUTO_RUN_WHOSE_MEASUREMENT_FAILED),
  play: async ({ canvasElement }) => {
    const standing = slotIn(canvasElement, 'quality-standing')

    await expect(standing).toHaveTextContent(/^失敗$/)
    await expect(standing.querySelector('[data-state-say]')).toHaveAttribute(
      'data-tone',
      'err',
    )
    await expect(
      settingsPanel(canvasElement).getByRole('button', { name: '再測定' }),
    ).not.toHaveAttribute('aria-disabled', 'true')
  },
}

export const 測定に使う録画が無い: Story = {
  args: withAutoRun(AUTO_RUN_WITH_NOTHING_TO_MEASURE_WITH),
  play: async ({ canvasElement }) => {
    await expect(slotIn(canvasElement, 'quality-standing')).toHaveTextContent(
      /^測定に使う録画がありません$/,
    )
  },
}

const QUALITY_ON_A_PHONE: Story['play'] = async ({ canvasElement }) => {
  await afterTheArrival(canvasElement)

  const quality = slotIn(canvasElement, 'encode-quality')
  const name = quality.parentElement?.querySelector('dt')

  await expect(name?.getBoundingClientRect().height).toBeLessThan(30)

  const panel = slotIn(canvasElement, 'encode-settings')
  const within390 = panel.getBoundingClientRect()

  for (const row of panel.querySelectorAll<HTMLElement>('dl > div')) {
    await expect(row.scrollWidth).toBeLessThanOrEqual(row.clientWidth)

    for (const part of row.querySelectorAll<HTMLElement>('dd > *')) {
      const box = part.getBoundingClientRect()

      await expect(box.left).toBeGreaterThanOrEqual(within390.left)
      await expect(box.right).toBeLessThanOrEqual(within390.right)
    }
  }
}

function sayingWhy(
  quality: EncodeAutoRun['quality'],
  standing: RegExp,
  why: string,
  tone: 'warn' | 'danger',
): Story {
  return {
    args: withAutoRun(autoRunWhoseQualitySays(quality)),
    play: async ({ canvasElement }) => {
      await expect(slotIn(canvasElement, 'quality-standing')).toHaveTextContent(
        standing,
      )

      const reason = slotIn(canvasElement, 'quality-reason')

      await expect(reason).toHaveTextContent(why)
      await expect(reason).toHaveAttribute('data-tone', tone)
      await expect(reason.closest('dl')).toBeNull()
    },
  }
}

export const ffmpegの版が読めず測れない: Story = {
  name: 'ffmpeg の版が読めず測れない',
  ...sayingWhy(
    { state: 'waiting', reason: 'programmeVersionUnread' },
    /^測定できません$/,
    'ffmpeg のバージョンを読み取れないため、画質を測定できません。',
    'warn',
  ),
}

export const 測れない理由があるときは再測定を頼める: Story = {
  args: withAutoRun(
    autoRunWhoseQualitySays({
      state: 'waiting',
      reason: 'programmeVersionUnread',
    }),
  ),
  play: async ({ canvasElement }) => {
    measureAgain.mockClear()

    const again = settingsPanel(canvasElement).getByRole('button', {
      name: '再測定',
    })

    await expect(again).not.toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(again)
    await waitFor(() => expect(measureAgain).toHaveBeenCalledTimes(1))
  },
}

export const 保存先が無く測れない: Story = sayingWhy(
  {
    state: 'waiting',
    measuredAt: '2026/08/09 03:12',
    reason: 'outputRootNotHeld',
  },
  /^測定できません$/,
  '保存先がこの機械に無いため、画質を測定できません。',
  'warn',
)

export const 基準の画質に届かなかった: Story = sayingWhy(
  {
    state: 'measured',
    measuredAt: '2026/08/09 03:12',
    reason: 'belowTheBaseline',
  },
  /^2026\/08\/09 03:12 測定$/,
  '最も高画質の値でも、基準の画質に届きませんでした。',
  'warn',
)

export const 測定でffmpegが失敗した: Story = {
  name: '測定で ffmpeg が失敗した',
  ...sayingWhy(
    { state: 'failed', reason: 'programmeFailed' },
    /^失敗$/,
    'ffmpeg が失敗したため、画質を測定できませんでした。',
    'danger',
  ),
}

export const 測定の出力が空だった: Story = sayingWhy(
  { state: 'failed', reason: 'nothingMade' },
  /^失敗$/,
  'ffmpeg の出力が空だったため、画質を測定できませんでした。',
  'danger',
)

export const 測定の結果を読めなかった: Story = sayingWhy(
  { state: 'failed', reason: 'noReading' },
  /^失敗$/,
  '比較の結果を読み取れなかったため、画質を測定できませんでした。',
  'danger',
)

export const 測定の作業場所が決まらなかった: Story = sayingWhy(
  { state: 'failed', reason: 'noWorkPlace' },
  /^失敗$/,
  '作業用の場所が決まらなかったため、画質を測定できませんでした。',
  'danger',
)

export const この版が知らない測定の理由: Story = sayingWhy(
  { state: 'failed', reason: 'somethingLater' as never },
  /^失敗$/,
  '画質を測定できませんでした。',
  'danger',
)

export const 電話の幅の測れない理由: Story = {
  args: withAutoRun(
    autoRunWhoseQualitySays({
      state: 'waiting',
      reason: 'programmeVersionUnread',
    }),
  ),
  parameters: { screen: PHONE },
  play: async (context) => {
    await QUALITY_ON_A_PHONE?.(context)

    const reason = slotIn(context.canvasElement, 'quality-reason')

    await expect(reason.getBoundingClientRect().right).toBeLessThanOrEqual(
      PHONE.width,
    )
  },
}

const SLOWER_THAN_THE_RECORDING =
  'エンコードが録画の長さより時間がかかっています。'

const A_BACKLOG_OF_30_HOURS =
  '待っているエンコードが終わるまで、約 30 時間かかる見込みです。'

const NOWHERE_TO_MEASURE = '保存先がこの機械に無いため、画質を測定できません。'

const FALLS_BEHIND = 'エンコードが録画に追いついていません。'

interface Band {
  slot: 'quality-reason' | 'encode-falling-behind'
  tone: 'warn' | 'danger'
  says: string
}

function bandsSay(expected: Band[]): Story['play'] {
  return async ({ canvasElement }) => {
    const bands = canvasElement.querySelectorAll<HTMLElement>(
      '[data-slot="encode-settings"] > [data-tone]',
    )

    await expect(bands).toHaveLength(expected.length)

    for (const one of expected) {
      const band = slotIn(canvasElement, one.slot)

      await expect(band).toHaveAttribute('data-tone', one.tone)
      await expect(band).toHaveAttribute(
        'role',
        one.tone === 'danger' ? 'alert' : 'status',
      )
      await expect(band).toHaveTextContent(new RegExp(`^${one.says}$`))
    }
  }
}

function fallsBehind(says: string): Band {
  return { slot: 'encode-falling-behind', tone: 'warn', says }
}

export const 録画より遅い: Story = {
  args: withAutoRun(AUTO_RUN_SLOWER_THAN_THE_RECORDING),
  play: bandsSay([fallsBehind(SLOWER_THAN_THE_RECORDING)]),
}

export const エンコードが溜まっている: Story = {
  args: withAutoRun(AUTO_RUN_WITH_A_BACKLOG),
  play: bandsSay([fallsBehind(A_BACKLOG_OF_30_HOURS)]),
}

export const 時間の分からない溜まり: Story = {
  args: withAutoRun({
    ...AUTO_RUN_MEASURED,
    fallingBehind: { reason: 'backlog' },
  }),
  play: bandsSay([fallsBehind(FALLS_BEHIND)]),
}

export const この版が知らない追いつかない理由: Story = {
  args: withAutoRun({
    ...AUTO_RUN_MEASURED,
    fallingBehind: { reason: 'somethingLater' as never },
  }),
  play: bandsSay([fallsBehind(FALLS_BEHIND)]),
}

export const 測れない理由と溜まっているのを別の帯で: Story = {
  args: withAutoRun(AUTO_RUN_WITH_A_BACKLOG_AND_NOWHERE_TO_MEASURE),
  play: bandsSay([
    { slot: 'quality-reason', tone: 'warn', says: NOWHERE_TO_MEASURE },
    fallsBehind(A_BACKLOG_OF_30_HOURS),
  ]),
}

export const 測定の失敗と溜まっているのを別の帯で: Story = {
  args: withAutoRun(AUTO_RUN_WITH_A_BACKLOG_AND_A_FAILED_MEASUREMENT),
  play: bandsSay([
    {
      slot: 'quality-reason',
      tone: 'danger',
      says: 'ffmpeg が失敗したため、画質を測定できませんでした。',
    },
    fallsBehind(A_BACKLOG_OF_30_HOURS),
  ]),
}

export const 電話の幅の追いつかない知らせ: Story = {
  args: withAutoRun(AUTO_RUN_WITH_A_BACKLOG_AND_NOWHERE_TO_MEASURE),
  parameters: { screen: PHONE },
  play: async (context) => {
    await QUALITY_ON_A_PHONE?.(context)
    await bandsSay([
      { slot: 'quality-reason', tone: 'warn', says: NOWHERE_TO_MEASURE },
      fallsBehind(A_BACKLOG_OF_30_HOURS),
    ])?.(context)

    for (const slot of ['quality-reason', 'encode-falling-behind']) {
      await expect(
        slotIn(context.canvasElement, slot).getBoundingClientRect().right,
      ).toBeLessThanOrEqual(PHONE.width)
    }
  },
}

function explaining(name: string, said: RegExp): Story['play'] {
  return async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const icon = settingsPanel(canvasElement).getByRole('img', {
      name: `${name}の説明`,
    })

    await userEvent.click(icon)

    await expect(await screen.findByRole('tooltip')).toHaveTextContent(said)
  }
}

export const 説明はもう一度押すと閉じる: Story = {
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const icon = settingsPanel(canvasElement).getByRole('img', {
      name: '画質の説明',
    })

    await userEvent.pointer({ keys: '[TouchA]', target: icon })
    await expect(await screen.findByRole('tooltip')).toBeVisible()

    await userEvent.pointer({ keys: '[TouchA]', target: icon })
    await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull())

    await userEvent.pointer({ keys: '[TouchA]', target: icon })
    await expect(await screen.findByRole('tooltip')).toBeVisible()
  },
}

export const 自動実行の説明: Story = {
  play: explaining('自動実行', /^録画が終わったら、自動でエンコードします。$/),
}

export const 保存先の説明: Story = {
  play: explaining('保存先', /^サーバーの設定で決まります。$/),
}

export const 選ぶ欄の保存先の説明: Story = {
  args: withAutoRun(AUTO_RUN_WITH_TWO_ROOTS),
  play: explaining('保存先', /^サーバーの設定で決まります。$/),
}

export const 画質の説明: Story = {
  play: explaining(
    '画質',
    /^録画を使って、画質を保てる中でいちばん小さくなる値を自動で選びます。$/,
  ),
}

export const 電話の幅の画質の説明: Story = {
  parameters: { screen: PHONE },
  play: async (context) => {
    await explaining(
      '画質',
      /^録画を使って、画質を保てる中でいちばん小さくなる値を自動で選びます。$/,
    )?.(context)

    const tip = (await screen.findByRole('tooltip')).closest(
      '[data-slot="tooltip-content"]',
    )
    const box = (tip ?? document.body).getBoundingClientRect()

    await expect(box.left).toBeGreaterThanOrEqual(0)
    await expect(box.right).toBeLessThanOrEqual(PHONE.width)
  },
}

const heldMeasure = fn<EncodeActions['onMeasureAgain']>(
  () =>
    new Promise((asked) => {
      heldAskings.push(() => asked({ state: 'ok' }))
    }),
)

const heldAskings: (() => void)[] = []

export const 再測定を頼む: Story = {
  args: {
    ...withAutoRun(AUTO_RUN_MEASURED),
    actions: { ...ACTIONS, onMeasureAgain: heldMeasure },
  },
  beforeEach: () => () => {
    for (const letGo of heldAskings.splice(0)) {
      letGo()
    }
  },
  play: async ({ canvasElement }) => {
    heldMeasure.mockClear()

    const again = settingsPanel(canvasElement).getByRole('button', {
      name: '再測定',
    })

    await userEvent.click(again)

    await waitFor(() =>
      expect(slotIn(canvasElement, 'quality-standing')).toHaveTextContent(
        /^待機中$/,
      ),
    )
    await expect(again).toHaveAttribute('aria-disabled', 'true')

    await userEvent.click(again)
    await expect(heldMeasure).toHaveBeenCalledTimes(1)
  },
}

const MEASURING_REFUSED =
  'この設定には測定するものがないため、再測定できませんでした。'

export const 再測定を断られる: Story = {
  args: {
    ...withAutoRun(AUTO_RUN_MEASURED),
    actions: {
      ...ACTIONS,
      onMeasureAgain: async () =>
        ({ state: 'rejected', message: MEASURING_REFUSED }) as const,
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(
      settingsPanel(canvasElement).getByRole('button', { name: '再測定' }),
    )

    await expect(
      await canvas.findByText(saying(MEASURING_REFUSED)),
    ).toBeVisible()
    await waitFor(() =>
      expect(slotIn(canvasElement, 'quality-standing')).toHaveTextContent(
        /^2026\/08\/09 03:12 測定$/,
      ),
    )
  },
}

export const 電話の幅の測ってある画質: Story = {
  args: withAutoRun(AUTO_RUN_MEASURED),
  parameters: { screen: PHONE },
  play: QUALITY_ON_A_PHONE,
}

export const 電話の幅の測定の失敗: Story = {
  args: withAutoRun(AUTO_RUN_WHOSE_MEASUREMENT_FAILED),
  parameters: { screen: PHONE },
  play: QUALITY_ON_A_PHONE,
}

export const 電話の幅の測定に使う録画が無い: Story = {
  args: withAutoRun(AUTO_RUN_WITH_NOTHING_TO_MEASURE_WITH),
  parameters: { screen: PHONE },
  play: QUALITY_ON_A_PHONE,
}

export const 保存先が決まっていない: Story = {
  args: withAutoRun(AUTO_RUN_WITH_NO_ROOT),
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const value = slotIn(canvasElement, 'where-artefacts-go')

    await expect(value).toHaveTextContent('未定義')
    await expect(value.querySelector('[data-state-say]')).toHaveAttribute(
      'data-tone',
      'warn',
    )
    await expect(await tipIn(value)).toHaveTextContent(
      '保存先が 1 つもなく、自動実行がジョブを登録しない状態。',
    )
  },
}

export const コーデックを変える: Story = {
  play: async ({ canvasElement }) => {
    settle.mockClear()

    await choose(canvasElement, 'コーデック', 'H.264')

    await waitFor(() =>
      expect(settle).toHaveBeenCalledWith({ ...AS_DEPLOYED, codec: 'h264' }),
    )
  },
}

export const エンコーダを変える: Story = {
  play: async ({ canvasElement }) => {
    settle.mockClear()

    await choose(canvasElement, 'エンコーダ', 'NVENC')

    await waitFor(() =>
      expect(settle).toHaveBeenCalledWith({
        ...AS_DEPLOYED,
        encoder: 'nvenc',
      }),
    )
  },
}

export const 解像度とフレームレートを変える: Story = {
  play: async ({ canvasElement }) => {
    settle.mockClear()

    await choose(canvasElement, '解像度', '1280×720(HD)')

    await waitFor(() =>
      expect(settle).toHaveBeenCalledWith({ ...AS_DEPLOYED, resolution: 'hd' }),
    )
    await closeTheList()

    const rates = await optionsOf(canvasElement, 'フレームレート')

    await expect(rates.map((one) => one.textContent)).toEqual([
      'ソースのまま',
      '30p',
      '60p',
    ])
    await userEvent.click(rates[1])

    await waitFor(() =>
      expect(settle).toHaveBeenCalledWith({
        ...AS_DEPLOYED,
        deinterlace: 'everyFrame',
      }),
    )
  },
}

const heldSaves: (() => void)[] = []

export const 設定の保存中: Story = {
  args: {
    actions: {
      ...ACTIONS,
      onSettle: () =>
        new Promise((saved) => {
          heldSaves.push(() => saved({ state: 'ok' }))
        }),
    },
  },
  beforeEach: () => () => {
    for (const letGo of heldSaves.splice(0)) {
      letGo()
    }
  },
  play: async ({ canvasElement }) => {
    const panel = settingsPanel(canvasElement)

    await choose(canvasElement, 'コーデック', 'H.264')

    await waitFor(() =>
      expect(slotIn(canvasElement, 'encode-settings')).toHaveAttribute(
        'aria-busy',
        'true',
      ),
    )
    await waitFor(() =>
      expect(
        panel.getByRole('combobox', { name: 'コーデック' }),
      ).toHaveTextContent('H.264'),
    )

    for (const field of ['コーデック', 'エンコーダ', '解像度']) {
      await expect(
        panel.getByRole('combobox', { name: field }),
      ).toHaveAttribute('aria-disabled', 'true')
      await expect(panel.getByRole('combobox', { name: field })).toBeDisabled()
    }

    await expect(
      panel.getByRole('switch', { name: '自動実行' }),
    ).toHaveAttribute('aria-disabled', 'true')
    await expect(panel.getByRole('switch', { name: '自動実行' })).toBeDisabled()
  },
}

const heldSettle = fn<EncodeActions['onSettle']>(
  () =>
    new Promise((saved) => {
      heldSaves.push(() => saved({ state: 'ok' }))
    }),
)

export const 今のコーデックを作れないエンコーダに替える: Story = {
  args: {
    ...withAutoRun(AUTO_RUN_ON_THE_CARD),
    actions: { ...ACTIONS, onSettle: heldSettle },
  },
  beforeEach: () => () => {
    for (const letGo of heldSaves.splice(0)) {
      letGo()
    }
  },
  play: async ({ canvasElement }) => {
    heldSettle.mockClear()

    const panel = settingsPanel(canvasElement)

    await choose(canvasElement, 'エンコーダ', 'ソフトウェア')

    await waitFor(() =>
      expect(heldSettle).toHaveBeenCalledWith({
        ...AS_DEPLOYED,
        encoder: 'software',
        codec: 'h264',
      }),
    )
    await expect(heldSettle).toHaveBeenCalledTimes(1)
    await waitFor(() =>
      expect(
        panel.getByRole('combobox', { name: 'コーデック' }),
      ).toHaveTextContent('H.264'),
    )
    await expect(slotIn(canvasElement, 'quality-value')).toHaveTextContent(
      `QP ${AUTO_RUN_ON_THE_CARD.quantiser}`,
    )
    await expect(slotIn(canvasElement, 'quality-standing')).toBeInTheDocument()
    await expect(
      settingsPanel(canvasElement).getByRole('button', { name: '再測定' }),
    ).toHaveAttribute('aria-disabled', 'true')
  },
}

const CODEC_REFUSED = 'コーデックの指定が正しくないため、保存できませんでした。'

export const 設定の保存の失敗: Story = {
  args: {
    actions: {
      ...ACTIONS,
      onSettle: async () =>
        ({ state: 'rejected', message: CODEC_REFUSED }) as const,
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await choose(canvasElement, 'コーデック', 'H.264')

    await expect(await canvas.findByText(saying(CODEC_REFUSED))).toBeVisible()
    await afterTheArrival(canvasElement)
    await waitFor(() =>
      expect(
        canvas.getByRole('combobox', { name: 'コーデック' }),
      ).toHaveTextContent('H.265'),
    )
  },
}

export const 電話の幅の設定: Story = {
  args: withAutoRun(AUTO_RUN_WITH_TWO_ROOTS),
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const panel = slotIn(canvasElement, 'encode-settings')
    const within390 = panel.getBoundingClientRect()

    await expect(within390.right).toBeLessThanOrEqual(PHONE.width)

    for (const row of panel.querySelectorAll<HTMLElement>('dl > div')) {
      await expect(row.scrollWidth).toBeLessThanOrEqual(row.clientWidth)

      for (const part of row.children) {
        const box = part.getBoundingClientRect()

        await expect(box.left).toBeGreaterThanOrEqual(within390.left)
        await expect(box.right).toBeLessThanOrEqual(within390.right)
      }
    }
  },
}

export const ジョブの行は使ったコーデックを言う: Story = {
  args: {
    screen: {
      ...ENCODE_SCREEN,
      jobs: jobsPage([QUEUED_JOB, RUNNING_JOB, COMPLETED_JOB]),
    },
  },
  play: async ({ canvasElement }) => {
    const rows = rowsOfTheTableHeaded(canvasElement, '番組')
    const made = rows.map(
      (row) => row.querySelector('[data-slot="job-made"]')?.textContent,
    )

    await expect(made).toEqual(['H.264', 'H.264', 'H.265'])
  },
}

export const 使用コア数の上限を変える: Story = {
  play: async ({ canvasElement }) => {
    settle.mockClear()

    const canvas = within(canvasElement)

    await userEvent.click(
      canvas.getByRole('combobox', { name: '使用コア数の上限' }),
    )

    const listbox = await screen.findByRole('listbox')

    await afterTheArrival(canvasElement)

    await userEvent.click(within(listbox).getByRole('option', { name: '3' }))

    await waitFor(() =>
      expect(settle).toHaveBeenCalledWith({ ...AS_DEPLOYED, mostCores: 3 }),
    )
  },
}

export const 自動実行を切る: Story = {
  play: async ({ canvasElement }) => {
    settle.mockClear()

    await userEvent.click(
      within(canvasElement).getByRole('switch', { name: '自動実行' }),
    )

    await waitFor(() =>
      expect(settle).toHaveBeenCalledWith({
        ...AS_DEPLOYED,
        automatically: false,
      }),
    )
  },
}

export const 自動実行の保存を断られる: Story = {
  args: {
    actions: {
      ...ACTIONS,
      onSettle: async () =>
        ({
          state: 'rejected',
          message:
            '使用コア数の上限がこの機械のコア数の範囲にないため、保存できませんでした。',
        }) as const,
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(
      canvas.getByRole('combobox', { name: '使用コア数の上限' }),
    )

    const listbox = await screen.findByRole('listbox')

    await afterTheArrival(canvasElement)

    await userEvent.click(within(listbox).getByRole('option', { name: '5' }))

    await expect(
      await canvas.findByText(
        saying(
          '使用コア数の上限がこの機械のコア数の範囲にないため、保存できませんでした。',
        ),
      ),
    ).toBeVisible()
    await afterTheArrival(canvasElement)
    await expect(
      canvas.getByRole('combobox', { name: '使用コア数の上限' }),
    ).toHaveTextContent('2')
  },
}

export const 自動実行の保存でサインインが切れている: Story = {
  args: {
    actions: {
      ...ACTIONS,
      onSettle: async () => ({ state: 'unauthenticated' }) as const,
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(canvas.getByRole('switch', { name: '自動実行' }))

    await expect(
      await canvas.findByText(
        saying('サインインが切れているため、保存できませんでした。'),
      ),
    ).toBeVisible()
    await expect(canvas.getByRole('switch', { name: '自動実行' })).toBeChecked()
  },
}

export const 自動実行の入切を断られる: Story = {
  args: {
    actions: {
      ...ACTIONS,
      onSettle: async () =>
        ({
          state: 'rejected',
          message: '自動実行の指定が入っていないため、保存できませんでした。',
        }) as const,
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(canvas.getByRole('switch', { name: '自動実行' }))

    await expect(
      await canvas.findByText(
        saying('自動実行の指定が入っていないため、保存できませんでした。'),
      ),
    ).toBeVisible()
    await expect(canvas.getByRole('switch', { name: '自動実行' })).toBeChecked()
  },
}

export const 札の並び: Story = {
  play: async ({ canvasElement }) => {
    const rows = rowsOfTheTableHeaded(canvasElement, '番組')

    await expect(rows.length).toBeGreaterThan(3)
    await saysItWithoutAnEdge(rows, JOB_STATE_COLUMN)
  },
}

const WHAT_THE_PICKED_JOBS_DO = '選んだジョブの操作'

function pickingRow(canvasElement: HTMLElement): HTMLElement {
  return within(canvasElement).getByRole('toolbar', {
    name: WHAT_THE_PICKED_JOBS_DO,
  })
}

function rowOf(canvasElement: HTMLElement, job: EncodeJob): HTMLElement {
  const row = canvasElement.querySelector<HTMLElement>(`[data-job="${job.id}"]`)

  if (!row) {
    throw new Error(`the row of ${job.title} is not on the screen`)
  }

  return row
}

function pickOf(canvasElement: HTMLElement, job: EncodeJob): HTMLElement {
  return within(rowOf(canvasElement, job)).getByRole('checkbox', {
    name: `${job.title} を選択`,
  })
}

async function startChoosing(canvasElement: HTMLElement) {
  await afterTheArrival(canvasElement)
  await userEvent.click(
    within(canvasElement).getByRole('button', { name: '選択' }),
  )
}

async function stopsChoosing(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)

  await waitFor(() => expect(canvas.queryByRole('toolbar')).toBeNull())
  await expect(canvas.queryAllByRole('checkbox')).toEqual([])
  for (const toggle of canvas.queryAllByRole('button', { name: '選択' })) {
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  }
}

export const 失敗の一覧に選ぶがある: Story = {
  args: { screen: FAILED_JOBS_SCREEN },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    const canvas = within(canvasElement)

    await expect(canvas.getByRole('button', { name: '選択' })).toBeVisible()
    await expect(canvas.queryByRole('toolbar')).toBeNull()
    await expect(canvas.queryAllByRole('checkbox')).toEqual([])
  },
}

export const やり直しを使い切って中断で終わったジョブ: Story = {
  args: { screen: FAILED_JOBS_SCREEN },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const givenUp = rowOf(canvasElement, GIVEN_UP_AS_INTERRUPTED_JOB)

    await reasonOnTheFace(givenUp, '中断')

    const said = await tipIn(cellOf(givenUp, JOB_STATE_COLUMN))

    await expect(said).toHaveTextContent('3 回目')
    await expect(said).not.toHaveTextContent('中断')

    for (const job of FAILED_JOBS) {
      await reasonOnTheFace(
        rowOf(canvasElement, job),
        FAILURE_LABEL[job.failure?.failure ?? 'timedOut'],
      )
    }
  },
}

const FAILED_IN_EVERY_WAY: EncodeJob[] = (
  Object.keys(FAILURE_LABEL) as EncodeFailure[]
).map((failure) => ({
  ...FAILED_JOB,
  id: `job-failed-as-${failure}`,
  failure: { failure, noticedAt: '2026/08/07 23:13' },
}))

export const どの失敗の理由も一行で列に収まる: Story = {
  args: {
    screen: {
      ...FAILED_JOBS_SCREEN,
      failed: FAILED_IN_EVERY_WAY.length,
      jobs: jobsPage(FAILED_IN_EVERY_WAY, { status: 'failed' }),
    },
  },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    for (const job of FAILED_IN_EVERY_WAY) {
      await reasonOnTheFace(
        rowOf(canvasElement, job),
        FAILURE_LABEL[job.failure?.failure ?? 'timedOut'],
      )
    }
  },
}

export const すべてのジョブの一覧には選ぶが無い: Story = {
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    const canvas = within(canvasElement)

    await expect(canvas.queryByRole('button', { name: '選択' })).toBeNull()
  },
}

export const 選ぶを押すと窓の下に帯が浮かぶ: Story = {
  args: { screen: FAILED_JOBS_SCREEN },
  parameters: { screen: { width: 1440, height: 900 } },
  play: async ({ canvasElement }) => {
    await startChoosing(canvasElement)
    const canvas = within(canvasElement)
    const bar = pickingRow(canvasElement)
    const row = within(bar)

    await expect(getComputedStyle(bar).position).toBe('fixed')
    await expect(row.getByText('ジョブを選択')).toBeVisible()
    await expect(row.getByRole('button', { name: '閉じる' })).toBeVisible()
    await expect(row.getByRole('button', { name: 'すべて選択' })).toBeVisible()
    await expect(
      row.getByRole('button', { name: 'まとめて再実行' }),
    ).toBeDisabled()
    await expect(canvas.getAllByRole('checkbox')).toHaveLength(
      FAILED_JOBS.length,
    )
    await expect(canvas.getByRole('button', { name: '選択' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    await userEvent.click(row.getByRole('button', { name: '閉じる' }))
    await stopsChoosing(canvasElement)
  },
}

export const 失敗したジョブを選ぶ: Story = {
  args: { screen: FAILED_JOBS_SCREEN },
  parameters: { screen: { width: 1440, height: 900 } },
  play: async ({ canvasElement }) => {
    await startChoosing(canvasElement)
    const bar = within(pickingRow(canvasElement))

    await userEvent.click(pickOf(canvasElement, FAILED_JOB))
    await userEvent.click(pickOf(canvasElement, FAILED_FOR_ROOM_JOB))

    await expect(pickingRow(canvasElement)).toHaveTextContent('2 件を選択')
    await expect(rowOf(canvasElement, FAILED_JOB)).toHaveAttribute(
      'data-state',
      'selected',
    )
    await expect(
      rowOf(canvasElement, FAILED_WITHOUT_A_SOURCE_JOB),
    ).not.toHaveAttribute('data-state')
    await expect(pickOf(canvasElement, FAILED_JOB)).toBeChecked()
    await expect(
      bar.getByRole('button', { name: 'まとめて再実行' }),
    ).toBeEnabled()
    await expect(window.location.pathname).not.toMatch(/\/recordings\//)

    await userEvent.click(bar.getByRole('button', { name: 'すべて選択' }))
    await expect(pickingRow(canvasElement)).toHaveTextContent(
      `${FAILED_JOBS.length} 件を選択`,
    )
    await expect(bar.getByRole('button', { name: 'すべて外す' })).toBeVisible()

    await userEvent.click(bar.getByRole('button', { name: 'すべて外す' }))
    await stopsChoosing(canvasElement)
  },
}

export const 行を押しても選ぶ: Story = {
  args: { screen: FAILED_JOBS_SCREEN },
  parameters: { screen: { width: 1440, height: 900 } },
  play: async ({ canvasElement }) => {
    await startChoosing(canvasElement)

    await userEvent.click(
      within(rowOf(canvasElement, FAILED_FOR_ROOM_JOB)).getByText(
        FAILED_FOR_ROOM_JOB.title!,
      ),
    )
    await expect(pickingRow(canvasElement)).toHaveTextContent('1 件を選択')
    await expect(window.location.pathname).not.toMatch(/\/recordings\//)

    await userEvent.click(pickOf(canvasElement, FAILED_FOR_ROOM_JOB))
    await stopsChoosing(canvasElement)
  },
}

export const Escで選ぶのをやめる: Story = {
  args: { screen: FAILED_JOBS_SCREEN },
  parameters: { screen: { width: 1440, height: 900 } },
  play: async ({ canvasElement }) => {
    await startChoosing(canvasElement)
    await userEvent.click(pickOf(canvasElement, FAILED_JOB))
    await userEvent.keyboard('{Escape}')
    await stopsChoosing(canvasElement)
  },
}

export const 選んだ失敗をまとめて再実行する: Story = {
  args: {
    screen: FAILED_JOBS_SCREEN,
    actions: { ...ACTIONS, onRerun: rerunOneOfThree },
  },
  parameters: { screen: { width: 1440, height: 900 } },
  play: async ({ canvasElement }) => {
    rerunOneOfThree.mockClear()
    await startChoosing(canvasElement)
    const bar = within(pickingRow(canvasElement))

    await userEvent.click(pickOf(canvasElement, FAILED_JOB))
    await userEvent.click(pickOf(canvasElement, FAILED_FOR_ROOM_JOB))
    await userEvent.click(pickOf(canvasElement, FAILED_WITHOUT_A_SOURCE_JOB))
    await userEvent.click(bar.getByRole('button', { name: 'まとめて再実行' }))

    await waitFor(() =>
      expect(rerunOneOfThree).toHaveBeenCalledWith(
        RERUN_ONE_OF_THREE.map((row) => row.id),
      ),
    )
    await expect(
      await screen.findByText(
        saying('1 件を再実行、2 件は再実行できませんでした。'),
      ),
    ).toBeVisible()
    await stopsChoosing(canvasElement)

    await waitFor(() =>
      expect(
        canvasElement.querySelector(`[data-job="${FAILED_JOB.id}"]`),
      ).toBeNull(),
    )
    await expect(
      within(rowOf(canvasElement, FAILED_FOR_ROOM_JOB)).getByText(
        saying('このジョブは残っていないため、再実行できませんでした。'),
      ),
    ).toBeVisible()
    await expect(
      within(rowOf(canvasElement, FAILED_WITHOUT_A_SOURCE_JOB)).getByText(
        saying('この録画は残っていないため、再実行できませんでした。'),
      ),
    ).toBeVisible()
  },
}

export const 選んだ失敗がすべて再実行できた: Story = {
  args: {
    screen: FAILED_JOBS_SCREEN,
    actions: { ...ACTIONS, onRerun: rerunEveryOne },
  },
  parameters: { screen: { width: 1440, height: 900 } },
  play: async ({ canvasElement }) => {
    rerunEveryOne.mockClear()
    await startChoosing(canvasElement)
    const canvas = within(canvasElement)
    const bar = within(pickingRow(canvasElement))

    await userEvent.click(pickOf(canvasElement, FAILED_JOB))
    await userEvent.click(pickOf(canvasElement, FAILED_WITHOUT_A_SOURCE_JOB))
    await userEvent.click(bar.getByRole('button', { name: 'まとめて再実行' }))

    await waitFor(() =>
      expect(rerunEveryOne).toHaveBeenCalledWith([
        FAILED_JOB.id,
        FAILED_WITHOUT_A_SOURCE_JOB.id,
      ]),
    )
    await expect(
      await screen.findByText(saying('2 件を再実行しました。')),
    ).toBeVisible()
    await stopsChoosing(canvasElement)
    await waitFor(() =>
      expect(rowsOfTheTableHeaded(canvasElement, '番組')).toHaveLength(
        FAILED_JOBS.length - 2,
      ),
    )
    await expect(
      within(rowOf(canvasElement, FAILED_FOR_ROOM_JOB)).queryByRole('status'),
    ).toBeNull()
    await expect(canvas.getByRole('button', { name: '選択' })).toBeVisible()
  },
}

export const まとめて再実行を断られる: Story = {
  args: {
    screen: FAILED_JOBS_SCREEN,
    actions: { ...ACTIONS, onRerun: rerunRefused },
  },
  parameters: { screen: { width: 1440, height: 900 } },
  play: async ({ canvasElement }) => {
    await startChoosing(canvasElement)
    const bar = within(pickingRow(canvasElement))

    await userEvent.click(pickOf(canvasElement, FAILED_JOB))
    await userEvent.click(bar.getByRole('button', { name: 'まとめて再実行' }))

    await expect(await screen.findByText(saying(RERUN_REFUSED))).toBeVisible()
    await expect(pickingRow(canvasElement)).toHaveTextContent('1 件を選択')
    await expect(rowsOfTheTableHeaded(canvasElement, '番組')).toHaveLength(
      FAILED_JOBS.length,
    )
  },
}

const WHERE_THE_TYPE_STEPS_UP_PX = 1440

export const 字の段が上がる幅でも枠に収まる表: Story = {
  parameters: { screen: { width: WHERE_THE_TYPE_STEPS_UP_PX, height: 1000 } },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const boxes = [
      ...canvasElement.querySelectorAll<HTMLElement>(
        '[data-slot="table-container"]',
      ),
    ]

    await expect(boxes).toHaveLength(1)

    for (const box of boxes) {
      const edge = box.getBoundingClientRect().right

      await expect(box.scrollWidth).toBeLessThanOrEqual(box.clientWidth)

      for (const press of box.querySelectorAll('button')) {
        await expect(press.getBoundingClientRect().right).toBeLessThanOrEqual(
          edge,
        )
      }
    }
  },
}

export const 狭い幅で収まらないほどのジョブ: Story = {
  args: { screen: MORE_JOBS_THAN_FIT },
  parameters: { screen: { width: 768, height: 1024 } },
  play: async ({ canvasElement }) => {
    await scrollsInsideWithItsHeaderHeld(canvasElement, '番組')
  },
}

export const 電話の幅では一行をカードに組む: Story = {
  args: 通常.args,
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await laysRowsAsCards(canvasElement)
    await afterTheArrival(canvasElement)

    const reasons = [
      ...canvasElement.querySelectorAll<HTMLElement>('td[data-label="理由"]'),
    ]
    const withoutAReason = reasons.filter(
      (cell) => !cell.querySelector('[data-slot="job-failure"]'),
    )

    await expect(withoutAReason.length).toBeGreaterThan(0)
    await expect(reasons.length).toBeGreaterThan(withoutAReason.length)

    for (const cell of reasons) {
      await expect(cell.getClientRects()).toHaveLength(
        withoutAReason.includes(cell) ? 0 : 1,
      )
    }
  },
}

export const 幅600pxからは表のまま: Story = {
  name: '幅600pxからは表のまま',
  args: 通常.args,
  parameters: { screen: FROM_600 },
  play: async ({ canvasElement }) => {
    await laysRowsAsATable(canvasElement)
  },
}

export const 電話の幅では下のタブの上の帯で選ぶ: Story = {
  args: { screen: FAILED_JOBS_SCREEN },
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await startChoosing(canvasElement)
    const band = pickingRow(canvasElement)

    await expect(band).toHaveAttribute('data-slot', 'picking-band')
    await expect(within(band).getByText('ジョブを選択')).toBeVisible()

    await userEvent.click(pickOf(canvasElement, FAILED_JOB))
    await expect(pickingRow(canvasElement)).toHaveTextContent('1 件を選択')
    await expect(
      within(band).getByRole('button', { name: 'まとめて再実行' }),
    ).toBeEnabled()
  },
}
