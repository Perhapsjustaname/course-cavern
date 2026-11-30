import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/dal';
import { getCertificate } from '@/lib/certificates';
import { formatDate } from '@/lib/format';
import { LogoMark } from '@/components/logo-mark';
import { PrintButton } from '@/components/learn/print-button';

// Anyone with the link can check a certificate, but search engines should not list them.
export const metadata: Metadata = { title: 'Certificate | Course Cavern', robots: { index: false, follow: false } };

type Props = { params: Promise<{ code: string }> };

export default async function CertificatePage({ params }: Props) {
  const certificate = await getCertificate((await params).code);
  if (!certificate) notFound();
  const [user, h] = await Promise.all([getCurrentUser(), headers()]);
  const address = `${h.get('host') ?? ''}/certificates/${certificate.code}`;

  return (
    <div className="certificate-sheet mx-auto w-full max-w-4xl px-5 py-8 sm:px-8 sm:py-12 print:max-w-none print:p-0">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        {user?.id === certificate.owner_id ? (
          <Link
            href="/learning"
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-label-md font-medium text-md-primary transition-colors duration-200 hover:bg-md-primary/10"
          >
            <span aria-hidden="true">←</span> My learning
          </Link>
        ) : (
          <span />
        )}
        <PrintButton />
      </div>

      <article className="rounded-md3-xl border-4 border-double border-md-primary/50 bg-md-background px-6 py-12 text-center sm:px-16 sm:py-16 print:rounded-none print:border-md-primary print:py-14">
        <p className="inline-flex items-center gap-2.5 text-title-lg font-medium tracking-tight">
          <LogoMark className="h-8 w-auto" />
          Course Cavern
        </p>
        <p className="mt-10 text-label-md font-medium tracking-[0.14em] text-md-primary uppercase">Certificate of completion</p>
        <h1 className="mt-6 text-[2.25rem] leading-tight font-medium tracking-tight break-words sm:text-display-lg">
          {certificate.student_name}
        </h1>
        <p className="mt-6 text-body-lg text-md-on-surface-variant">finished the online course</p>
        <p className="mx-auto mt-2 max-w-2xl text-headline-md font-medium tracking-tight break-words">{certificate.course_title}</p>
        <p className="mt-2 text-body-md text-md-on-surface-variant">taught by {certificate.instructor_name}</p>
        <p className="mt-8 text-body-md">{formatDate(certificate.issued_at)}</p>

        <div className="mx-auto mt-10 max-w-xl border-t border-md-outline/20 pt-6 text-label-md text-md-on-surface-variant">
          <p>
            Certificate number <span className="font-medium text-md-on-surface tabular-nums">{certificate.code}</span>
          </p>
          <p className="mt-1 break-words">Check it at {address}</p>
          <p className="mt-3 text-label-sm">
            This shows the student finished every lesson in an online course on Course Cavern. It is not a licence or a
            trade qualification.
          </p>
        </div>
      </article>
    </div>
  );
}
