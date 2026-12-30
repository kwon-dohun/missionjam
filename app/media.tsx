'use client'
import { useState } from 'react'
import { formats, Format } from '../lib/formats'
import { Upload } from './controls'
export function Media({
  allowed,
  current,
  url,
  source,
}: {
  allowed: Format[]
  current?: Format
  url?: string
  source?: string
}) {
  const [kind, setKind] = useState(current || allowed[0])
  return (
    <>
      <label>
        제출 형식
        <select
          name="format"
          value={kind}
          onChange={(e) => setKind(e.target.value as Format)}
        >
          {allowed.map((t) => (
            <option key={t} value={t}>
              {formats[t]}
            </option>
          ))}
        </select>
      </label>
      {kind === 'image' ? (
        <>
          {current === 'image' && (
            <img src={url} alt="현재 이미지" className="max-h-48 rounded-xl" />
          )}
          <Upload required={current !== 'image'} />
        </>
      ) : (
        <label>
          {kind === 'video'
            ? 'YouTube 공개 영상 링크'
            : '작품을 실행할 외부 HTTPS 주소'}
          <input
            name="link"
            type="url"
            placeholder="https://"
            required
            defaultValue={current === kind ? url : ''}
          />
        </label>
      )}
      <label>
        공개할 GitHub 저장소 · 선택 사항
        <input
          name="source"
          type="url"
          placeholder="https://github.com/owner/repository"
          defaultValue={source}
        />
      </label>
    </>
  )
}
