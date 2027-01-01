'use server'

import { revalidatePath } from 'next/cache'

import type {
  DiskAsked,
  MovePlanned,
  MoveStarted,
  Placement,
  StorageWrite,
} from '@/repository/storage'
import {
  askMove,
  callOffMove,
  placeRecordings,
  planMove,
  switchDisk,
} from '@/repository/storage'

const STORAGE = '/settings/storage'

function readTheRecordingsAgain(ids: readonly string[]): void {
  revalidatePath(STORAGE)
  revalidatePath('/library')

  for (const id of ids) {
    revalidatePath(`/recordings/${id}`)
  }
}

export async function placeNewRecordings(
  placement: Placement,
): Promise<StorageWrite> {
  const result = await placeRecordings(placement)

  revalidatePath(STORAGE)

  return result
}

export async function turnDisk(
  disk: DiskAsked,
  use: boolean,
): Promise<StorageWrite> {
  const result = await switchDisk(disk, use)

  revalidatePath(STORAGE)

  return result
}

export async function planMoveFrom(from: string): Promise<MovePlanned> {
  return planMove({ from })
}

export async function moveEverything(
  from: string,
  to: string,
): Promise<MoveStarted> {
  const result = await askMove({ from }, to)

  revalidatePath(STORAGE)

  return result
}

export async function callOffTheMove(from: string): Promise<StorageWrite> {
  const result = await callOffMove(from)

  revalidatePath(STORAGE)

  return result
}

export async function callOffTheMoveOf(
  id: string,
  from: string,
): Promise<StorageWrite> {
  const result = await callOffMove(from)

  readTheRecordingsAgain([id])

  return result
}

export async function planMoveOf(ids: string[]): Promise<MovePlanned> {
  return planMove({ ids })
}

export async function moveRecordings(
  ids: string[],
  to: string,
): Promise<MoveStarted> {
  const result = await askMove({ ids }, to)

  readTheRecordingsAgain(ids)

  return result
}
