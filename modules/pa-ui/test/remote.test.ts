import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { mutateRemoteConfig, readRemoteSnapshot, type PaRemoteServiceLike } from '../src/node/remote.ts'

test('readRemoteSnapshot and mutateRemoteConfig persist settings offline without exposing relay token', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pa-ui-remote-'))
  try {
    const before = await readRemoteSnapshot(dir)
    assert.equal(before.mounted, false)
    assert.equal(before.config.lanListen, ':8790')
    assert.equal(before.config.hasRelayAccessToken, false)

    const saved = await mutateRemoteConfig(dir, {
      lanListen: ':8791',
      relayUrl: 'https://relay.example.com/',
      relayAccessToken: 'secret-relay-tok',
      pairTtlMs: 600_000,
    })
    assert.equal(saved.restarted, false)
    assert.equal(saved.snapshot.config.lanListen, ':8791')
    assert.equal(saved.snapshot.config.relayUrl, 'https://relay.example.com')
    assert.equal(saved.snapshot.config.hasRelayAccessToken, true)
    assert.equal((saved.snapshot.config as unknown as Record<string, unknown>).relayAccessToken, undefined)

    const raw = JSON.parse(await readFile(join(dir, 'config.json'), 'utf8')) as Record<string, unknown>
    assert.equal(raw.relayAccessToken, 'secret-relay-tok')

    const cleared = await mutateRemoteConfig(dir, { clearRelayAccessToken: true })
    assert.equal(cleared.snapshot.config.hasRelayAccessToken, false)

    await assert.rejects(() => mutateRemoteConfig(dir, { relayUrl: 'ftp://bad.example' }), /https/)
    await assert.rejects(() => mutateRemoteConfig(dir, { lanListen: 'not-a-port' }), /监听地址/)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('readRemoteSnapshot delegates to mounted paRemote service and forwards hot-restart config updates', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pa-ui-remote-live-'))
  let updatedRelay = ''
  const fakeService: PaRemoteServiceLike = {
    async status() {
      return {
        running: true, sidecarReady: true, publicKey: 'pk123', fingerprint: '0123456789abcdef',
        certFingerprint: 'a'.repeat(64), roomId: 'b'.repeat(64), lanUrls: ['https://192.168.1.9:8790'],
        relayUrl: updatedRelay, relayConnected: Boolean(updatedRelay), activeSessions: 1,
        onlineDevices: ['dev-1'], devices: [], activeLeases: [], activeVoice: 0,
      }
    },
    configSnapshot() {
      return { lanListen: ':8790', relayUrl: updatedRelay, hasRelayAccessToken: false, pairTtlMs: 300_000, dshUpstream: 'http://127.0.0.1:8765' }
    },
    async updateConfig(patch) {
      updatedRelay = patch.relayUrl ?? updatedRelay
      return { config: this.configSnapshot(), restarted: true, status: await this.status() }
    },
    async createPairSession() { return {} },
    async revokeDevice() { return { removed: true, kicked: 1 } },
    async revokeBrowserLease() { return { revoked: true } },
  }

  try {
    const snap = await readRemoteSnapshot(dir, fakeService)
    assert.equal(snap.mounted, true)
    assert.equal(snap.sidecarReady, true)
    assert.equal(snap.fingerprint, '0123456789abcdef')

    const res = await mutateRemoteConfig(dir, { relayUrl: 'https://cf.example.com' }, fakeService)
    assert.equal(res.restarted, true)
    assert.equal(res.snapshot.relayUrl, 'https://cf.example.com')
    assert.equal(res.snapshot.relayConnected, true)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
