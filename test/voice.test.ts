import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { mutateVoiceHotword, readVoiceSnapshot } from '../src/node/voice.ts'

test('readVoiceSnapshot hides secrets and summarizes tools and providers', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pa-ui-voice-'))
  try {
    writeFileSync(join(dir, 'config.json'), JSON.stringify({
      elevenlabs: { apiKey: 'secret_elevenlabs_key' },
      qwenElevenlabs: { llmApiKey: 'secret_llm_key', funasrUrl: 'http://asr.example.invalid:8790' },
    }))
    writeFileSync(join(dir, 'url.txt'), 'http://127.0.0.1:8787/#token=secret_voice_token')
    writeFileSync(join(dir, 'tools.json'), JSON.stringify([
      {
        name: 'check_gpu',
        description: '查询显卡状态',
        timeoutMs: 2000,
        http: { url: 'http://127.0.0.1:8123/api', headers: { Authorization: 'Bearer secret_token' } },
      },
    ]))
    writeFileSync(join(dir, 'hotwords.json'), JSON.stringify({ hotwords: ['昔涟', '流萤'] }))

    const snapshot = readVoiceSnapshot(dir, {
      active: false,
      webCallAvailable: true,
      providers: { list: () => ['fake', 'elevenlabs', 'qwen-elevenlabs'] },
    })

    assert.equal(snapshot.mounted, true)
    assert.deepEqual(snapshot.providers, ['fake', 'elevenlabs', 'qwen-elevenlabs'])
    assert.deepEqual(snapshot.configuredProviders, ['elevenlabs', 'qwenElevenlabs'])
    assert.equal(snapshot.canLaunch, true)
    assert.equal(snapshot.funasrConfigured, true)
    assert.deepEqual(snapshot.hotwords, ['昔涟', '流萤'])
    assert.deepEqual(snapshot.tools, [{ name: 'check_gpu', description: '查询显卡状态', kind: 'http', timeoutMs: 2000 }])
    assert.equal(JSON.stringify(snapshot).includes('secret_'), false)
    assert.equal(JSON.stringify(snapshot).includes('asr.example.invalid'), false)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('mutateVoiceHotword adds, removes, deduplicates, and syncs to FunASR', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'pa-ui-voice-hotword-'))
  try {
    writeFileSync(join(dir, 'config.json'), JSON.stringify({
      qwenElevenlabs: { funasrUrl: 'http://127.0.0.1:8790' },
    }))

    let syncedPayload: unknown
    const mockFetch: typeof fetch = async (_input, init) => {
      syncedPayload = JSON.parse(String(init?.body ?? '{}'))
      return new Response(JSON.stringify({ hotwords: [] }), { status: 200 })
    }

    const added = await mutateVoiceHotword(dir, { action: 'add', word: '立华奏' }, mockFetch)
    assert.deepEqual(added, { hotwords: ['立华奏'], synced: true })
    assert.deepEqual(syncedPayload, { action: 'set', words: ['立华奏'] })

    const dup = await mutateVoiceHotword(dir, { action: 'add', word: ' 立华奏 ' }, mockFetch)
    assert.deepEqual(dup.hotwords, ['立华奏'])

    const removed = await mutateVoiceHotword(dir, { action: 'remove', word: '立华奏' }, mockFetch)
    assert.deepEqual(removed, { hotwords: [], synced: true })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
