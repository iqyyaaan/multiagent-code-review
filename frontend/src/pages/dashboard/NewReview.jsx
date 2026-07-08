import PageHeader from '../../components/PageHeader'
import { useReviewFlow } from '../../hooks/useReviewFlow'
import CodeInputPanel from '../../components/review/CodeInputPanel'
import ReportView from '../../components/review/ReportView'
import PRReportView from '../../components/review/PRReportView'

export default function NewReview() {
  const flow = useReviewFlow()
  const { report, prReport } = flow

  return (
    <div>
      <PageHeader title="New review" description="Paste code, upload a file, or point at GitHub" />
      <div className="p-8">
        <div className={report || prReport ? 'grid grid-cols-1 xl:grid-cols-[440px_1fr] gap-6 items-start' : 'max-w-xl'}>
          <CodeInputPanel flow={flow} />
          {report && <ReportView report={report} flow={flow} />}
          {prReport && <PRReportView prReport={prReport} exportPDF={flow.exportPDF} exporting={flow.exporting} />}
        </div>
      </div>
    </div>
  )
}
