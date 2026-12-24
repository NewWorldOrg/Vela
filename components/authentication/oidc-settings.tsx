'use client'

import { useId, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'

import type {
  OidcConfig,
  OidcConfigChange,
  OidcSaveResult,
} from '@/repository/oidc'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { InlineAlert } from '@/components/vela/inline-alert'
import { Field, FieldLabel } from '@/components/vela/field'
import { KeyIcon, SuccessIcon } from '@/components/vela/icons'
import { RedirectUri } from '@/components/authentication/redirect-uri'
import { Sentences } from '@/components/vela/sentences'

const ONE_A_LINE = '1 行に 1 つ'

export function OidcSettings({
  config,
  onSave,
}: {
  config: OidcConfig
  onSave: (change: OidcConfigChange) => Promise<OidcSaveResult>
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [refusal, setRefusal] = useState<string>()
  const [saved, setSaved] = useState(false)
  const [discoveryUrl, setDiscoveryUrl] = useState(config.discoveryUrl)
  const [clientId, setClientId] = useState(config.clientId)
  const [clientSecret, setClientSecret] = useState('')
  const [groups, setGroups] = useState(config.allowedGroups.join('\n'))
  const [domains, setDomains] = useState(config.allowedHostedDomains.join('\n'))
  const discoveryId = useId()
  const clientIdId = useId()
  const secretId = useId()
  const groupsId = useId()
  const domainsId = useId()

  const save = () =>
    startTransition(async () => {
      setRefusal(undefined)

      const result = await onSave({
        discoveryUrl: discoveryUrl.trim(),
        clientId: clientId.trim(),
        clientSecret: clientSecret.length > 0 ? clientSecret : undefined,
        allowedGroups: linesOf(groups),
        allowedHostedDomains: linesOf(domains),
      })

      if (result.state === 'refused') {
        setSaved(false)
        setRefusal(result.message)

        return
      }

      setClientSecret('')
      setSaved(true)
      router.refresh()
    })

  return (
    <div className="flex flex-col gap-[calc(18rem/16)]">
      <div>
        <span className="block text-ui font-bold text-ink">
          登録すべき redirect URI
        </span>
        <div className="mt-2">
          <RedirectUri value={config.redirectUri} />
        </div>
      </div>

      {config.secretLost && (
        <InlineAlert tone="danger">
          client secret を読めなくなりました。入れ直してください。
        </InlineAlert>
      )}

      {config.admitsEveryone && (
        <InlineAlert tone="warn">
          絞り込みが設定されていないため、テナントで認証できる全員が通ります。
        </InlineAlert>
      )}

      <div className="flex flex-col gap-3.5">
        <Field>
          <FieldLabel htmlFor={discoveryId}>discovery URL</FieldLabel>
          <Input
            id={discoveryId}
            type="url"
            inputMode="url"
            placeholder="https://"
            value={discoveryUrl}
            disabled={pending}
            onChange={(event) => setDiscoveryUrl(event.target.value)}
          />
        </Field>

        <Field>
          <FieldLabel htmlFor={clientIdId}>client ID</FieldLabel>
          <Input
            id={clientIdId}
            value={clientId}
            disabled={pending}
            onChange={(event) => setClientId(event.target.value)}
          />
        </Field>

        <Field>
          <FieldLabel htmlFor={secretId}>client secret</FieldLabel>
          <Input
            id={secretId}
            type="password"
            autoComplete="off"
            placeholder={
              config.secretHeld ? '保持しています' : '保持していません'
            }
            value={clientSecret}
            disabled={pending}
            onChange={(event) => setClientSecret(event.target.value)}
          />
        </Field>

        <Field>
          <FieldLabel htmlFor={groupsId}>許可グループ</FieldLabel>
          <Textarea
            id={groupsId}
            rows={3}
            placeholder={ONE_A_LINE}
            value={groups}
            disabled={pending}
            onChange={(event) => setGroups(event.target.value)}
          />
        </Field>

        <Field>
          <FieldLabel htmlFor={domainsId}>許可ドメイン</FieldLabel>
          <Textarea
            id={domainsId}
            rows={3}
            placeholder={ONE_A_LINE}
            value={domains}
            disabled={pending}
            onChange={(event) => setDomains(event.target.value)}
          />
        </Field>
      </div>

      <span aria-live="polite">
        {refusal && (
          <InlineAlert tone="danger">
            保存できませんでした。{refusal}
          </InlineAlert>
        )}
        {saved && (
          <span className="flex items-start gap-[calc(9rem/16)] rounded-md bg-surface-2 px-3 py-2 text-sub text-ink">
            <SuccessIcon className="mt-[calc(3rem/16)] size-[calc(15rem/16)] shrink-0" />
            <Sentences>保存しました。</Sentences>
          </span>
        )}
      </span>

      <div>
        <Button disabled={pending} onClick={save}>
          <KeyIcon />
          {pending ? '到達を確かめています' : '保存'}
        </Button>
      </div>
    </div>
  )
}

function linesOf(value: string): string[] {
  return value
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
}
