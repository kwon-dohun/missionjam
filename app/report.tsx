import { report } from './operations'
export function Flag({ kind, id }: { kind: string; id: string }) {
  return (
    <details className="flag">
      <summary>신고</summary>
      <form action={report} className="talk">
        <input type="hidden" name="kind" value={kind} />
        <input type="hidden" name="target" value={id} />
        <input
          name="reason"
          placeholder="신고 사유"
          maxLength={500}
          pattern=".*\S.*"
          required
        />
        <button className="primary">접수</button>
      </form>
    </details>
  )
}
