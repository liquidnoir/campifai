'use client'
import { notFound, useParams } from 'next/navigation'
import FormPager from '../../../components/FormPager'
import WorksPage from '../../../components/WorksPage'
import { IS_CLASSICAL } from '../../../lib/site'
import { FORM_OF_SLUG } from '../../../lib/works'

// /works/sonatas, /works/symphonies, /works/concertos: kun på den klassiske side
export default function WorksByForm() {
  const { slug } = useParams()
  const form = FORM_OF_SLUG[slug]
  if (!IS_CLASSICAL || !form) notFound()
  return (
    <FormPager>
      <WorksPage form={form} />
    </FormPager>
  )
}
