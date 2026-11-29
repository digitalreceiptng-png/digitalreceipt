'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { Download, Copy, ArrowLeft, ExternalLink, CheckCircle, Mail, Loader2, X, Bell, BellOff, Banknote, CalendarClock, Folder, GitMerge, Search, MessageSquare, Plus, Trash2, Printer, ChevronDown, Pencil } from 'lucide-react'

type ReminderFrequency = 'weekly' | 'biweekly' | 'monthly'

const FREQUENCY_LABELS: Record<ReminderFrequency, string> = {
  weekly:   'Weekly',
  biweekly: 'Every 2 weeks',
  monthly:  'Monthly',
}
import VerificationCard from '@/components/receipt/VerificationCard'
import AmountInput from '@/components/ui/AmountInput'
import InstallmentSchedule from './InstallmentSchedule'
import EditItems from './EditItems'
import EditName from './EditName'
import EditReferenceNumber from './EditReferenceNumber'
import EditAmountPaid from './EditAmountPaid'
import DeleteReceipt from './DeleteReceipt'
import type { Receipt, ReceiptItem } from '@/types'

type FullReceipt = Receipt & { items: ReceiptItem[] }

export default function ReceiptDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [receipt, setReceipt] = useState<FullReceipt | null>(null)
  const [paymentReceipts, setPaymentReceipts] = useState<FullReceipt[]>([])
  const [parentReceipt, setParentReceipt] = useState<{ id: string; total_amount: number; receipt_number: string; items?: any[] } | null>(null)
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)

  // Email state
  const [emailOpen, setEmailOpen] = useState(false)
  const [emailInput, setEmailInput] = useState('')
  const [sending, setSending] = useState(false)
  const [emailSent, setEmailSent] = useState(false)
  const [emailHistory, setEmailHistory] = useState<{ email: string; send_count: number; last_sent_at: string }[]>([])
  const [emailError, setEmailError] = useState('')

  // SMS state
  const [smsOpen, setSmsOpen] = useState(false)
  const [smsPhones, setSmsPhones] = useState<string[]>([''])
  const [smsSending, setSmsSending] = useState(false)
  const [smsSent, setSmsSent] = useState(false)
  const [smsError, setSmsError] = useState('')
  const [smsHistory, setSmsHistory] = useState<{ phone: string; send_count: number; last_sent_at: string }[]>([])

  // Record payment state
  const [paymentOpen, setPaymentOpen] = useState(false)
  const [paymentAmount, setPaymentAmount] = useState('')
  const [paymentSaving, setPaymentSaving] = useState(false)
  const [paymentError, setPaymentError] = useState('')
  const [paymentDone, setPaymentDone] = useState(false)
  const [installmentRefreshToken, setInstallmentRefreshToken] = useState(0)

  // Reminder state
  const [reminderOpen, setReminderOpen] = useState(false)
  const [activeReminder, setActiveReminder] = useState<{ frequency: ReminderFrequency; next_send_at: string; send_count: number } | null>(null)
  const [reminderLoaded, setReminderLoaded] = useState(false)
  const [reminderFreq, setReminderFreq] = useState<ReminderFrequency>('weekly')
  const [reminderStartDate, setReminderStartDate] = useState('')
  const [reminderEmail, setReminderEmail] = useState('')
  const [reminderChannel, setReminderChannel] = useState<'email' | 'sms'>('email')
  const [reminderPhone, setReminderPhone] = useState('')
  const [reminderSaving, setReminderSaving] = useState(false)
  const [reminderCancelling, setReminderCancelling] = useState(false)
  const [reminderSendingNow, setReminderSendingNow] = useState(false)
  const [reminderError, setReminderError] = useState('')
  const [reminderSaved, setReminderSaved] = useState(false)
  const [reminderSentNow, setReminderSentNow] = useState(false)

  // Installment state
  const [installmentOpen, setInstallmentOpen] = useState(false)
  const [editItemsOpen, setEditItemsOpen] = useState(false)
  const [editNameOpen, setEditNameOpen] = useState(false)
  const [editReferenceOpen, setEditReferenceOpen] = useState(false)
  const [editAmountPaidOpen, setEditAmountPaidOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [restoring, setRestoring] = useState(false)

  // Merge state
  const [mergeOpen, setMergeOpen] = useState(false)
  const [mergeSearch, setMergeSearch] = useState('')
  const [mergeResults, setMergeResults] = useState<{ id: string; receipt_number: string; buyer_name: string; total_amount: number; balance_due: number; transaction_date: string }[]>([])
  const [mergeSearching, setMergeSearching] = useState(false)
  const [mergingId, setMergingId] = useState<string | null>(null)
  const [mergeDone, setMergeDone] = useState(false)
  const [mergeError, setMergeError] = useState('')

  // Print state
  const [printMenuOpen, setPrintMenuOpen] = useState(false)

  // Group state
  const [groups, setGroups] = useState<{ id: string; name: string; color: string }[]>([])
  const [groupPickerOpen, setGroupPickerOpen] = useState(false)
  const [groupMoving, setGroupMoving] = useState(false)
  const [currentGroupId, setCurrentGroupId] = useState<string | null>(null)
  const [sellerLogoUrl, setSellerLogoUrl] = useState<string | null>(null)

  useEffect(() => {
    fetch(`/api/receipts/${id}`)
      .then(r => r.json())
      .then(data => {
        if (data.receipt) {
          setReceipt(data.receipt)
          setEmailInput(data.receipt.buyer_email ?? '')
          setSmsPhones([data.receipt.buyer_phone ?? ''])
          setReminderPhone(data.receipt.buyer_phone ?? '')
          setPaymentReceipts(data.paymentReceipts ?? [])
          setParentReceipt(data.parentReceipt ?? null)
          setCurrentGroupId(data.receipt.group_id ?? null)
          // Fetch logo — sub-account logo preferred over profile logo. Returned
          // (not fired-and-forgotten) so loading only clears once this resolves —
          // otherwise the card briefly renders with no logo, flashing the default
          // DigitalReceipt.ng branding before switching to the seller's actual one.
          const subId = data.receipt.sub_account_id
          return (subId ? fetch(`/api/sub-accounts/${subId}/logo-url`) : fetch('/api/profile'))
            .then(r => r.json())
            .then(d => setSellerLogoUrl((subId ? d.logo_url : d.profile?.logo_url) ?? null))
            .catch(() => {})
        } else {
          router.push('/dashboard/receipts')
        }
      })
      .finally(() => setLoading(false))
    // Load groups
    fetch('/api/receipt-groups').then(r => r.json()).then(d => setGroups(d.groups ?? []))
  }, [id, router])

  // Pre-load merge targets when panel opens
  useEffect(() => {
    if (!mergeOpen || !receipt) return
    searchMergeTargets(receipt.buyer_name ?? '')
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mergeOpen])

  // Load addresses this receipt's email has previously gone to, so they're one click away
  useEffect(() => {
    if (!emailOpen) return
    fetch(`/api/receipts/${id}/email`).then(r => r.json()).then(d => setEmailHistory(d.history ?? [])).catch(() => {})
  }, [emailOpen, id])

  // Load numbers this receipt's SMS has previously gone to, so they're one click away
  useEffect(() => {
    if (!smsOpen) return
    fetch(`/api/receipts/${id}/sms`).then(r => r.json()).then(d => setSmsHistory(d.history ?? [])).catch(() => {})
  }, [smsOpen, id])

  // Load existing reminder when panel opens
  useEffect(() => {
    if (!reminderOpen || reminderLoaded) return
    fetch(`/api/reminders/${id}`)
      .then(r => r.json())
      .then(data => {
        if (data.reminder?.is_active) {
          setActiveReminder(data.reminder)
          setReminderFreq(data.reminder.frequency)
        }
        setReminderLoaded(true)
      })
  }, [reminderOpen, reminderLoaded, id])

  const effectiveReminderEmail = receipt?.buyer_email || reminderEmail
  const effectiveReminderPhone = reminderPhone || receipt?.buyer_phone || ''

  async function saveReminder() {
    setReminderError('')
    if (!effectiveReminderEmail.trim()) { setReminderError('Enter the buyer\'s email address to send reminders.'); return }
    setReminderSaving(true)
    const res = await fetch('/api/reminders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ receiptId: id, frequency: reminderFreq, startDate: reminderStartDate || undefined, overrideEmail: effectiveReminderEmail.trim() }),
    })
    const data = await res.json()
    setReminderSaving(false)
    if (!res.ok) { setReminderError(data.error ?? 'Failed to save reminder.'); return }
    setActiveReminder(data.reminder)
    setReminderSaved(true)
    setTimeout(() => setReminderSaved(false), 3000)
  }

  async function cancelReminder() {
    setReminderError('')
    setReminderCancelling(true)
    const res = await fetch(`/api/reminders/${id}`, { method: 'DELETE' })
    setReminderCancelling(false)
    if (!res.ok) { setReminderError('Failed to cancel reminder.'); return }
    setActiveReminder(null)
  }

  async function recordPayment() {
    const amount = parseFloat(String(paymentAmount).replace(/,/g, ''))
    // A payment larger than the outstanding balance is allowed — it goes
    // through and shows up as overpaid rather than being rejected.
    if (!amount || amount <= 0) {
      setPaymentError('Enter a valid amount.')
      return
    }
    setPaymentError('')
    setPaymentSaving(true)
    const res = await fetch(`/api/receipts/${id}/record-payment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount }),
    })
    const data = await res.json()
    setPaymentSaving(false)
    if (!res.ok) { setPaymentError(data.error ?? 'Failed to record payment.'); return }
    // Update local receipt state
    setReceipt(r => r ? { ...r, amount_paid: data.amountPaid, balance_due: data.balanceDue, overpaid: data.overpaid } : r)
    setPaymentDone(true)
    setPaymentAmount('')
    setInstallmentRefreshToken(t => t + 1)
    if (data.balanceDue === 0) setActiveReminder(null)
    if (data.paymentReceipt) {
      setPaymentReceipts(prev => [...prev, { ...data.paymentReceipt, items: data.paymentReceipt.items ?? [] }])
    }
    setTimeout(() => { setPaymentOpen(false); setPaymentDone(false) }, 3000)
  }

  async function sendReminderNow() {
    setReminderError('')
    if (reminderChannel === 'sms') {
      if (!effectiveReminderPhone.trim()) { setReminderError('Enter the buyer\'s phone number to send an SMS reminder.'); return }
    } else if (!effectiveReminderEmail.trim()) {
      setReminderError('Enter the buyer\'s email address to send reminders.'); return
    }
    setReminderSendingNow(true)
    const res = await fetch(`/api/reminders/${id}/send-now`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        channel: reminderChannel,
        overrideEmail: effectiveReminderEmail.trim(),
        overridePhone: effectiveReminderPhone.trim(),
      }),
    })
    const data = await res.json()
    setReminderSendingNow(false)
    if (!res.ok) { setReminderError(data.error ?? 'Failed to send.'); return }
    setReminderSentNow(true)
    setTimeout(() => setReminderSentNow(false), 4000)
  }

  async function searchMergeTargets(q: string) {
    setMergeSearch(q)
    setMergeSearching(true)
    const res = await fetch(`/api/receipts/search-balance?buyerName=${encodeURIComponent(q || receipt?.buyer_name || '')}&excludeId=${id}`)
    const data = await res.json()
    setMergeSearching(false)
    setMergeResults(data.receipts ?? [])
  }

  async function mergeInto(targetId: string) {
    setMergeError('')
    setMergingId(targetId)
    const res = await fetch(`/api/receipts/${id}/merge-into`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetReceiptId: targetId }),
    })
    const data = await res.json()
    setMergingId(null)
    if (!res.ok) { setMergeError(data.error ?? 'Failed to merge.'); return }
    setMergeDone(true)
    setMergeOpen(false)
    // Redirect to the target receipt after 1.5s
    setTimeout(() => router.push(`/dashboard/receipts/${targetId}`), 1500)
  }

  function copyLink() {
    const url = `${window.location.origin}/r/${receipt?.unique_identifier}`
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  async function restoreReceipt() {
    if (!receipt) return
    setRestoring(true)
    const res = await fetch(`/api/receipts/${receipt.id}/restore`, { method: 'POST' })
    setRestoring(false)
    if (res.ok) setReceipt(r => r ? { ...r, status: 'active' } : r)
  }

  async function sendEmail() {
    if (!emailInput.trim()) { setEmailError('Enter a valid email address.'); return }
    setSending(true)
    setEmailError('')
    const res = await fetch(`/api/receipts/${id}/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: emailInput.trim() }),
    })
    const data = await res.json()
    setSending(false)
    if (!res.ok) { setEmailError(data.error ?? 'Failed to send email.'); return }
    fetch(`/api/receipts/${id}/email`).then(r => r.json()).then(d => setEmailHistory(d.history ?? [])).catch(() => {})
    setEmailSent(true)
    setTimeout(() => { setEmailOpen(false); setEmailSent(false) }, 3000)
  }

  async function sendSms() {
    const validPhones = smsPhones.map(p => p.trim()).filter(Boolean)
    if (validPhones.length === 0) { setSmsError('Enter at least one phone number.'); return }
    setSmsSending(true)
    setSmsError('')
    const res = await fetch(`/api/receipts/${id}/sms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phones: validPhones }),
    })
    const data = await res.json()
    setSmsSending(false)
    if (!res.ok) { setSmsError(data.error ?? 'Failed to send SMS.'); return }
    fetch(`/api/receipts/${id}/sms`).then(r => r.json()).then(d => setSmsHistory(d.history ?? [])).catch(() => {})
    if (data.warning) setSmsError(data.warning)
    setSmsSent(true)
    setTimeout(() => { setSmsOpen(false); setSmsSent(false); setSmsError('') }, 4000)
  }

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-96">
        <div className="w-5 h-5 border-2 border-forest/30 border-t-forest rounded-full animate-spin" />
      </div>
    )
  }

  if (!receipt) return null

  const verifyUrl = `${typeof window !== 'undefined' ? window.location.origin : ''}/r/${receipt.unique_identifier}`

  return (
    <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-4 sm:space-y-5">
      {/* Back button */}
      <button onClick={() => router.push('/dashboard/receipts')} className="inline-flex items-center gap-2 px-4 py-2 bg-forest text-white rounded-lg text-sm font-semibold hover:bg-forest-bright transition-colors">
        <ArrowLeft size={15} />
        Back to Receipts
      </button>

      {receipt.status === 'deleted' && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-red-200 bg-red-50">
          <p className="text-sm text-red-800">This receipt was deleted{receipt.deleted_at ? ` on ${new Date(receipt.deleted_at).toLocaleDateString('en-NG', { day: '2-digit', month: 'short', year: 'numeric' })}` : ''}. It's hidden everywhere except here.</p>
          <button
            onClick={restoreReceipt}
            disabled={restoring}
            className="flex items-center gap-2 px-3.5 py-2 bg-white border border-red-300 text-red-800 text-sm font-semibold rounded-lg hover:bg-red-100 disabled:opacity-50 transition-colors shrink-0"
          >
            {restoring ? <Loader2 size={14} className="animate-spin" /> : null}
            {restoring ? 'Restoring…' : 'Restore'}
          </button>
        </div>
      )}

      {/* Action buttons — 2-col grid on mobile, flex row on desktop */}
      <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
        <button
          onClick={copyLink}
          className="flex items-center justify-center gap-2 px-3.5 py-2.5 border border-border rounded-lg text-sm text-ink-muted hover:border-forest/40 hover:text-forest transition-colors bg-white"
        >
          {copied ? <CheckCircle size={15} className="text-green-600" /> : <Copy size={15} />}
          {copied ? 'Copied!' : 'Copy link'}
        </button>

        <Link
          href={verifyUrl}
          target="_blank"
          className="flex items-center justify-center gap-2 px-3.5 py-2.5 border border-border rounded-lg text-sm text-ink-muted hover:border-forest/40 hover:text-forest transition-colors bg-white"
        >
          <ExternalLink size={15} />
          View public
        </Link>

        <button
          onClick={() => { setEmailOpen(v => !v); setSmsOpen(false); setEmailError(''); setEmailSent(false) }}
          className="flex items-center justify-center gap-2 px-3.5 py-2.5 border border-forest/50 bg-forest-light text-forest rounded-lg text-sm font-semibold hover:bg-forest hover:text-white transition-colors"
        >
          <Mail size={15} />
          Email receipt
        </button>

        <button
          onClick={() => { setSmsOpen(v => !v); setEmailOpen(false); setSmsError(''); setSmsSent(false) }}
          className="flex items-center justify-center gap-2 px-3.5 py-2.5 border border-forest/50 bg-forest-light text-forest rounded-lg text-sm font-semibold hover:bg-forest hover:text-white transition-colors"
        >
          <MessageSquare size={15} />
          SMS receipt
        </button>

        <Link
          href={`/api/receipts/${receipt.id}/pdf`}
          className="flex items-center justify-center gap-2 px-3.5 py-2.5 bg-forest text-white rounded-lg text-sm font-semibold hover:bg-forest-bright transition-colors"
        >
          <Download size={15} />
          Download PDF
        </Link>

        {/* Print with paper size picker */}
        <div className="relative">
          <button
            onClick={() => setPrintMenuOpen(v => !v)}
            className="flex items-center justify-center gap-2 px-3.5 py-2.5 border border-border rounded-lg text-sm text-ink-muted hover:border-forest/40 hover:text-forest transition-colors bg-white"
          >
            <Printer size={15} />
            Print
            <ChevronDown size={12} />
          </button>
          {printMenuOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setPrintMenuOpen(false)} />
              <div className="absolute left-0 top-full mt-1 z-20 bg-white border border-border rounded-xl shadow-lg py-1 min-w-[160px]">
                <p className="text-xs text-ink-dim px-3 py-1.5 font-medium border-b border-border">Select paper size</p>
                {(['A4', 'LETTER', 'LEGAL', 'A5'] as const).map(size => (
                  <a
                    key={size}
                    href={`/api/receipts/${receipt.id}/pdf?print=1&size=${size}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setPrintMenuOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 text-sm text-ink hover:bg-surface transition-colors"
                  >
                    <Printer size={13} className="text-ink-dim" />
                    {size === 'LETTER' ? 'Letter (US)' : size === 'LEGAL' ? 'Legal (US)' : size}
                  </a>
                ))}
              </div>
            </>
          )}
        </div>

        {receipt.status !== 'deleted' && (
          // Kept visible even once fully paid — a further payment still needs
          // somewhere to go, and should show up as overpaid rather than being
          // impossible to record in the first place.
          <button
            onClick={() => { setPaymentOpen(v => !v); setPaymentError(''); setPaymentDone(false) }}
            className="flex items-center justify-center gap-2 px-3.5 py-2.5 border border-border rounded-lg text-sm text-ink-muted hover:border-green-500/50 hover:text-green-700 bg-white transition-colors"
          >
            <Banknote size={15} />
            Update payment
          </button>
        )}

        {(receipt.balance_due ?? 0) > 0 && (
          <button
            onClick={() => { setReminderOpen(v => !v); setReminderError('') }}
            className={`flex items-center justify-center gap-2 px-3.5 py-2.5 border rounded-lg text-sm font-semibold transition-colors ${
              activeReminder
                ? 'border-amber-400 bg-amber-50 text-amber-700 hover:bg-amber-100'
                : 'border-border text-ink-muted hover:border-forest/40 hover:text-forest bg-white'
            }`}
          >
            <Bell size={15} />
            {activeReminder ? 'Reminder active' : 'Send/Set Reminder'}
          </button>
        )}

        {(receipt.balance_due ?? 0) > 0 && (
          <button
            onClick={() => setInstallmentOpen(v => !v)}
            className={`flex items-center justify-center gap-2 px-3.5 py-2.5 border rounded-lg text-sm font-semibold transition-colors ${
              installmentOpen
                ? 'border-blue-400 bg-blue-50 text-blue-700'
                : 'border-border text-ink-muted hover:border-blue-400/50 hover:text-blue-700 bg-white'
            }`}
          >
            <CalendarClock size={15} />
            Installment Schedule
          </button>
        )}

        <button
          onClick={() => setEditItemsOpen(v => !v)}
          className={`flex items-center justify-center gap-2 px-3.5 py-2.5 border rounded-lg text-sm font-semibold transition-colors ${
            editItemsOpen
              ? 'border-blue-400 bg-blue-50 text-blue-700'
              : 'border-border text-ink-muted hover:border-blue-400/50 hover:text-blue-700 bg-white'
          }`}
        >
          <Pencil size={15} />
          Edit Items
        </button>

        <button
          onClick={() => setEditNameOpen(v => !v)}
          className={`flex items-center justify-center gap-2 px-3.5 py-2.5 border rounded-lg text-sm font-semibold transition-colors ${
            editNameOpen
              ? 'border-blue-400 bg-blue-50 text-blue-700'
              : 'border-border text-ink-muted hover:border-blue-400/50 hover:text-blue-700 bg-white'
          }`}
        >
          <Pencil size={15} />
          Edit Name
        </button>

        <button
          onClick={() => setEditReferenceOpen(v => !v)}
          className={`flex items-center justify-center gap-2 px-3.5 py-2.5 border rounded-lg text-sm font-semibold transition-colors ${
            editReferenceOpen
              ? 'border-blue-400 bg-blue-50 text-blue-700'
              : 'border-border text-ink-muted hover:border-blue-400/50 hover:text-blue-700 bg-white'
          }`}
        >
          <Pencil size={15} />
          Edit {receipt.reference_number && receipt.reference_number === receipt.receipt_number ? ((receipt as any).reference_label || 'Reference') : 'Receipt No.'}
        </button>

        <button
          onClick={() => setEditAmountPaidOpen(v => !v)}
          className={`flex items-center justify-center gap-2 px-3.5 py-2.5 border rounded-lg text-sm font-semibold transition-colors ${
            editAmountPaidOpen
              ? 'border-blue-400 bg-blue-50 text-blue-700'
              : 'border-border text-ink-muted hover:border-blue-400/50 hover:text-blue-700 bg-white'
          }`}
        >
          <Banknote size={15} />
          Edit Amount Paid
        </button>

        {receipt.status !== 'deleted' && (
          <button
            onClick={() => setDeleteOpen(v => !v)}
            className={`flex items-center justify-center gap-2 px-3.5 py-2.5 border rounded-lg text-sm font-semibold transition-colors ${
              deleteOpen
                ? 'border-red-400 bg-red-50 text-red-700'
                : 'border-border text-ink-muted hover:border-red-400/50 hover:text-red-700 bg-white'
            }`}
          >
            <Trash2 size={15} />
            Delete Receipt
          </button>
        )}

        {/* Merge into existing receipt */}
        {!receipt.parent_receipt_id && (
          <button
            onClick={() => { setMergeOpen(v => !v); setMergeError(''); setMergeDone(false) }}
            className={`flex items-center justify-center gap-2 px-3.5 py-2.5 border rounded-lg text-sm font-semibold transition-colors ${
              mergeDone
                ? 'border-green-400 bg-green-50 text-green-700'
                : mergeOpen
                ? 'border-orange-400 bg-orange-50 text-orange-700'
                : 'border-border text-ink-muted hover:border-orange-400/50 hover:text-orange-700 bg-white'
            }`}
          >
            <GitMerge size={15} />
            {mergeDone ? 'Merged!' : 'Merge to receipt'}
          </button>
        )}

        {/* Add to group */}
        <div className="relative">
          <button
            onClick={() => setGroupPickerOpen(v => !v)}
            className={`flex items-center justify-center gap-2 px-3.5 py-2.5 border rounded-lg text-sm font-semibold transition-colors ${
              currentGroupId
                ? 'border-violet-400 bg-violet-50 text-violet-700'
                : 'border-border text-ink-muted hover:border-violet-400/50 hover:text-violet-700 bg-white'
            }`}
          >
            <Folder size={15} />
            {currentGroupId ? (groups.find(g => g.id === currentGroupId)?.name ?? 'In Group') : 'Add to Group'}
          </button>
          {groupPickerOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setGroupPickerOpen(false)} />
              <div className="absolute left-0 top-full mt-1 z-20 bg-white border border-border rounded-xl shadow-lg py-1 min-w-[180px]">
                <p className="text-xs text-ink-dim px-3 py-1.5 font-medium border-b border-border">Move to group</p>
                {currentGroupId && (
                  <button
                    onClick={async () => {
                      setGroupMoving(true)
                      await fetch('/api/receipts/assign-group', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ receiptIds: [id], groupId: null }) })
                      setCurrentGroupId(null); setGroupMoving(false); setGroupPickerOpen(false)
                    }}
                    disabled={groupMoving}
                    className="w-full text-left px-3 py-2 text-xs text-ink-muted hover:bg-surface flex items-center gap-2"
                  >
                    <Folder size={12} /> Remove from group
                  </button>
                )}
                {groups.map(g => (
                  <button
                    key={g.id}
                    onClick={async () => {
                      setGroupMoving(true)
                      await fetch('/api/receipts/assign-group', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ receiptIds: [id], groupId: g.id }) })
                      setCurrentGroupId(g.id); setGroupMoving(false); setGroupPickerOpen(false)
                    }}
                    disabled={groupMoving || currentGroupId === g.id}
                    className="w-full text-left px-3 py-2 text-xs text-ink hover:bg-surface flex items-center gap-2 disabled:opacity-50"
                  >
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ background: g.color }} />
                    {g.name}
                    {currentGroupId === g.id && <span className="ml-auto text-violet-500 text-xs">✓</span>}
                  </button>
                ))}
                {groups.length === 0 && (
                  <p className="px-3 py-2 text-xs text-ink-dim">No groups yet. Create one on the receipts page.</p>
                )}
                {groupMoving && <p className="px-3 py-2 text-xs text-ink-dim flex items-center gap-1"><Loader2 size={11} className="animate-spin" /> Moving…</p>}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Email panel */}
      {emailOpen && (
        <div className="bg-white border border-border rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-ink">Email receipt to customer</p>
              <p className="text-xs text-ink-muted mt-0.5">
                The customer will receive a verified receipt email from DigitalReceipt.ng on your behalf.
              </p>
            </div>
            <button onClick={() => setEmailOpen(false)} className="text-ink-dim hover:text-ink transition-colors">
              <X size={16} />
            </button>
          </div>

          {emailSent ? (
            <div className="flex items-center gap-2 text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-4 py-3">
              <CheckCircle size={16} />
              Receipt sent to {emailInput}
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={emailInput}
                  onChange={e => { setEmailInput(e.target.value); setEmailError('') }}
                  placeholder="customer@email.com, another@email.com"
                  className="flex-1 px-3.5 py-2.5 bg-white border border-border rounded-lg text-sm text-ink placeholder:text-ink-dim focus:outline-none focus:ring-2 focus:ring-forest/20 focus:border-forest/60 transition-colors"
                />
                <button
                  onClick={sendEmail}
                  disabled={sending}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 bg-forest text-white rounded-lg text-sm font-semibold hover:bg-forest-bright transition-colors disabled:cursor-not-allowed"
                >
                  {sending ? <Loader2 size={14} className="animate-spin" /> : <Mail size={14} />}
                  {sending ? 'Sending…' : 'Send'}
                </button>
              </div>
              <p className="text-xs text-ink-dim">Separate multiple addresses with a comma.</p>
              {(() => {
                const currentEmails = emailInput.split(',').map(e => e.trim().toLowerCase()).filter(Boolean)
                const suggestions = emailHistory.filter(h => !currentEmails.includes(h.email.toLowerCase()))
                if (suggestions.length === 0) return null
                return (
                  <div className="pt-1">
                    <p className="text-[11px] text-ink-dim mb-1.5">Previously sent to</p>
                    <div className="flex flex-wrap gap-1.5">
                      {suggestions.map(h => (
                        <button
                          key={h.email}
                          type="button"
                          onClick={() => {
                            setEmailInput(v => {
                              const trimmed = v.trim()
                              return trimmed ? `${trimmed.replace(/,\s*$/, '')}, ${h.email}` : h.email
                            })
                            setEmailError('')
                          }}
                          className="px-2.5 py-1 text-xs rounded-full border border-border text-ink-muted hover:border-forest/40 hover:text-forest transition-colors"
                        >
                          {h.email}{h.send_count > 1 ? ` ×${h.send_count}` : ''}
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })()}
            </div>
          )}

          {emailError && (
            <p className="text-xs text-danger">{emailError}</p>
          )}

          <p className="text-xs text-ink-dim">
            The email will say: <span className="font-medium text-ink-muted">&ldquo;{receipt.seller_name} sent you a receipt&rdquo;</span>
          </p>
        </div>
      )}

      {/* SMS panel */}
      {smsOpen && receipt && (
        <div className="bg-white border border-border rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-ink">SMS receipt to customer</p>
              <p className="text-xs text-ink-muted mt-0.5">
                The verification link will be texted to the number(s) below. <strong>₦10</strong> is deducted per number sent.
              </p>
            </div>
            <button onClick={() => setSmsOpen(false)} className="text-ink-dim hover:text-ink transition-colors">
              <X size={16} />
            </button>
          </div>

          {smsSent ? (
            <div className="flex items-center gap-2 text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-4 py-3">
              <CheckCircle size={16} />
              SMS sent successfully!
            </div>
          ) : (
            <div className="space-y-2">
              {smsPhones.map((phone, idx) => (
                <div key={idx} className="flex gap-2">
                  <input
                    type="tel"
                    value={phone}
                    onChange={e => {
                      const updated = [...smsPhones]
                      updated[idx] = e.target.value
                      setSmsPhones(updated)
                      setSmsError('')
                    }}
                    placeholder={idx === 0 ? 'Customer phone number' : `Extra number ${idx}`}
                    className="flex-1 px-3.5 py-2.5 bg-white border border-border rounded-lg text-sm text-ink placeholder:text-ink-dim focus:outline-none focus:ring-2 focus:ring-forest/20 focus:border-forest/60 transition-colors"
                  />
                  {idx > 0 && (
                    <button
                      onClick={() => setSmsPhones(smsPhones.filter((_, i) => i !== idx))}
                      className="p-2.5 text-ink-dim hover:text-danger transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
              <div className="flex items-center justify-between">
                <button
                  onClick={() => setSmsPhones([...smsPhones, ''])}
                  className="flex items-center gap-1.5 text-xs text-forest hover:text-forest-bright transition-colors"
                >
                  <Plus size={13} />
                  Add another number
                </button>
                <button
                  onClick={sendSms}
                  disabled={smsSending}
                  className="flex items-center gap-2 px-4 py-2.5 bg-forest text-white rounded-lg text-sm font-semibold hover:bg-forest-bright transition-colors disabled:cursor-not-allowed"
                >
                  {smsSending ? <Loader2 size={14} className="animate-spin" /> : <MessageSquare size={14} />}
                  {smsSending ? 'Sending…' : `Send SMS${smsPhones.filter(Boolean).length > 1 ? ` (₦${smsPhones.filter(Boolean).length * 10})` : ' (₦10)'}`}
                </button>
              </div>
              {smsHistory.filter(h => !smsPhones.includes(h.phone)).length > 0 && (
                <div className="pt-1">
                  <p className="text-[11px] text-ink-dim mb-1.5">Previously sent to</p>
                  <div className="flex flex-wrap gap-1.5">
                    {smsHistory.filter(h => !smsPhones.includes(h.phone)).map(h => (
                      <button
                        key={h.phone}
                        type="button"
                        onClick={() => {
                          const emptyIdx = smsPhones.findIndex(p => !p.trim())
                          if (emptyIdx >= 0) {
                            const updated = [...smsPhones]
                            updated[emptyIdx] = h.phone
                            setSmsPhones(updated)
                          } else {
                            setSmsPhones([...smsPhones, h.phone])
                          }
                        }}
                        className="px-2.5 py-1 text-xs rounded-full border border-border text-ink-muted hover:border-forest/40 hover:text-forest transition-colors"
                      >
                        {h.phone}{h.send_count > 1 ? ` ×${h.send_count}` : ''}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {smsError && <p className="text-xs text-danger">{smsError}</p>}
        </div>
      )}

      {/* Update payment panel */}
      {paymentOpen && (
        <div className="bg-white border border-border rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-ink flex items-center gap-2">
                <Banknote size={15} className="text-green-600" />
                Update payment
              </p>
              <p className="text-xs text-ink-muted mt-0.5">
                Outstanding balance: <strong>₦{(receipt.balance_due ?? 0).toLocaleString('en-NG', { minimumFractionDigits: 2 })}</strong>
              </p>
            </div>
            <button onClick={() => setPaymentOpen(false)} className="text-ink-dim hover:text-ink transition-colors">
              <X size={15} />
            </button>
          </div>

          {paymentDone ? (
            <div className="flex items-center gap-2 text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-4 py-3">
              <CheckCircle size={15} />
              {(receipt.overpaid ?? 0) > 0
                ? `Payment recorded. Overpaid by ₦${(receipt.overpaid ?? 0).toLocaleString('en-NG', { minimumFractionDigits: 2 })}.`
                : (receipt.balance_due ?? 0) === 0
                ? 'Fully paid — balance cleared and reminder stopped.'
                : `Payment recorded. ₦${(receipt.balance_due ?? 0).toLocaleString('en-NG', { minimumFractionDigits: 2 })} still outstanding.`}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-ink-muted pointer-events-none z-10">₦</span>
                  <AmountInput
                    value={paymentAmount}
                    onChange={v => { setPaymentAmount(v); setPaymentError('') }}
                    placeholder="0.00"
                    className="w-full pl-7 pr-3.5 py-2.5 bg-white border border-border rounded-lg text-sm text-ink focus:outline-none focus:ring-2 focus:ring-forest/20 focus:border-forest/60 transition-colors"
                  />
                </div>
                <button
                  onClick={() => setPaymentAmount(String(receipt.balance_due ?? 0))}
                  className="px-3 py-2.5 border border-border rounded-lg text-xs text-ink-muted hover:border-forest/40 hover:text-forest bg-white transition-colors whitespace-nowrap"
                >
                  Full
                </button>
              </div>
              <button
                onClick={recordPayment}
                disabled={paymentSaving || !paymentAmount}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-forest text-white rounded-lg text-sm font-semibold hover:bg-forest-bright disabled:opacity-50 transition-colors"
              >
                {paymentSaving ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle size={14} />}
                {paymentSaving ? 'Saving…' : 'Update Payment'}
              </button>
              {paymentError && <p className="text-xs text-danger">{paymentError}</p>}
              <p className="text-xs text-ink-dim">Partial payments are supported. A fee of <strong>₦200</strong> is deducted from your wallet per update.</p>
            </div>
          )}
        </div>
      )}

      {/* Reminder panel */}
      {reminderOpen && (
        <div className="bg-white border border-border rounded-xl p-5 space-y-4">
          {/* Header */}
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-ink flex items-center gap-2">
              <Bell size={14} className="text-amber-500" />
              Payment reminder
              <span className="text-xs font-normal text-ink-muted">· ₦{(receipt.balance_due ?? 0).toLocaleString('en-NG', { minimumFractionDigits: 2 })} outstanding</span>
            </p>
            <button onClick={() => setReminderOpen(false)} className="text-ink-dim hover:text-ink transition-colors shrink-0">
              <X size={15} />
            </button>
          </div>

          {!reminderLoaded ? (
            <div className="flex items-center gap-2 text-sm text-ink-muted py-1">
              <Loader2 size={14} className="animate-spin" /> Loading…
            </div>
          ) : (
            <div className="space-y-3">

              {/* Channel toggle for "send now" */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => { setReminderChannel('email'); setReminderError('') }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${reminderChannel === 'email' ? 'bg-forest text-white border-forest' : 'bg-white text-ink-muted border-border hover:border-forest/40'}`}
                >
                  <Mail size={12} /> Email
                </button>
                <button
                  type="button"
                  onClick={() => { setReminderChannel('sms'); setReminderError('') }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${reminderChannel === 'sms' ? 'bg-forest text-white border-forest' : 'bg-white text-ink-muted border-border hover:border-forest/40'}`}
                >
                  <MessageSquare size={12} /> SMS · ₦10
                </button>
              </div>

              {/* Email input when buyer has no email on the receipt */}
              {reminderChannel === 'email' && !receipt.buyer_email && (
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-ink-muted">Buyer email address</label>
                  <input
                    type="email"
                    value={reminderEmail}
                    onChange={e => { setReminderEmail(e.target.value); setReminderError('') }}
                    placeholder="buyer@example.com"
                    className="w-full px-3.5 py-2 border border-border rounded-lg text-sm text-ink placeholder:text-ink-dim focus:outline-none focus:ring-2 focus:ring-forest/20 focus:border-forest/60 transition-colors bg-white"
                  />
                  <p className="text-xs text-ink-dim">This receipt has no buyer email. Enter one to send reminders.</p>
                </div>
              )}

              {/* Phone input when SMS is selected — prefilled from the receipt, editable */}
              {reminderChannel === 'sms' && (
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-ink-muted">Buyer phone number</label>
                  <input
                    type="tel"
                    value={reminderPhone}
                    onChange={e => { setReminderPhone(e.target.value); setReminderError('') }}
                    placeholder="0803xxxxxxx"
                    className="w-full px-3.5 py-2 border border-border rounded-lg text-sm text-ink placeholder:text-ink-dim focus:outline-none focus:ring-2 focus:ring-forest/20 focus:border-forest/60 transition-colors bg-white"
                  />
                  {!receipt.buyer_phone && (
                    <p className="text-xs text-ink-dim">This receipt has no buyer phone. Enter one to send an SMS reminder.</p>
                  )}
                </div>
              )}

              {/* Active reminder status */}
              {activeReminder && (
                <div className="flex items-center gap-2 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  <Bell size={12} className="shrink-0" />
                  <span>
                    Sending <strong>{FREQUENCY_LABELS[activeReminder.frequency]}</strong>
                    {' · '}Next: {new Date(activeReminder.next_send_at).toLocaleDateString('en-NG', { day: '2-digit', month: 'short', year: 'numeric' })}
                    {activeReminder.send_count > 0 && ` · ${activeReminder.send_count} sent`}
                  </span>
                </div>
              )}

              {/* Send now */}
              <div className="flex items-center gap-2">
                <button
                  onClick={sendReminderNow}
                  disabled={reminderSendingNow}
                  className="flex items-center gap-2 px-4 py-2.5 bg-forest text-white text-sm font-semibold rounded-lg hover:bg-forest-bright disabled:opacity-50 transition-colors"
                >
                  {reminderSendingNow ? <Loader2 size={14} className="animate-spin" /> : reminderChannel === 'sms' ? <MessageSquare size={14} /> : <Mail size={14} />}
                  {reminderSendingNow ? 'Sending…' : 'Send reminder now'}
                </button>
                {reminderSentNow && (
                  <span className="flex items-center gap-1 text-xs text-green-700">
                    <CheckCircle size={13} /> Sent to {reminderChannel === 'sms' ? effectiveReminderPhone : effectiveReminderEmail}
                  </span>
                )}
              </div>

              {/* Divider */}
              <div className="flex items-center gap-3">
                <div className="flex-1 h-px bg-border" />
                <span className="text-xs text-ink-dim shrink-0">or schedule recurring</span>
                <div className="flex-1 h-px bg-border" />
              </div>

              {/* Frequency + date */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs text-ink-muted mb-1">Frequency</label>
                  <select
                    value={reminderFreq}
                    onChange={e => setReminderFreq(e.target.value as ReminderFrequency)}
                    className="w-full px-3 py-2 border border-border rounded-lg text-sm text-ink bg-white focus:outline-none focus:ring-2 focus:ring-forest/20 focus:border-forest/60"
                  >
                    {Object.entries(FREQUENCY_LABELS).map(([val, label]) => (
                      <option key={val} value={val}>{label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-ink-muted mb-1">First send <span className="text-ink-dim">(optional)</span></label>
                  <input
                    type="date"
                    value={reminderStartDate}
                    min={new Date().toISOString().split('T')[0]}
                    onChange={e => setReminderStartDate(e.target.value)}
                    className="w-full px-3 py-2 border border-border rounded-lg text-sm text-ink bg-white focus:outline-none focus:ring-2 focus:ring-forest/20 focus:border-forest/60"
                  />
                </div>
              </div>
              <button
                onClick={saveReminder}
                disabled={reminderSaving}
                className="w-full flex items-center justify-center gap-1.5 px-4 py-2.5 border border-forest text-forest text-sm font-semibold rounded-lg hover:bg-forest-light disabled:opacity-50 transition-colors"
              >
                {reminderSaving ? <Loader2 size={13} className="animate-spin" /> : <Bell size={13} />}
                {activeReminder ? 'Update Schedule' : 'Schedule Reminder'}
              </button>

              {reminderSaved && (
                <p className="flex items-center gap-1.5 text-xs text-green-700">
                  <CheckCircle size={12} />
                  {reminderStartDate
                    ? `Scheduled — first email sends ${new Date(reminderStartDate).toLocaleDateString('en-NG', { day: '2-digit', month: 'short' })}.`
                    : 'Reminder set — sends automatically on schedule.'}
                </p>
              )}

              {reminderError && <p className="text-xs text-danger">{reminderError}</p>}

              {/* Cancel */}
              {activeReminder && (
                <button
                  onClick={cancelReminder}
                  disabled={reminderCancelling}
                  className="flex items-center gap-1.5 text-xs text-ink-dim hover:text-danger transition-colors disabled:opacity-50"
                >
                  <BellOff size={12} />
                  {reminderCancelling ? 'Cancelling…' : 'Cancel recurring reminder'}
                </button>
              )}

              {!activeReminder && (
                <p className="text-xs text-ink-dim">Stops automatically when the balance is cleared.</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Installment Schedule panel */}
      {installmentOpen && receipt && (
        <InstallmentSchedule
          receiptId={receipt.id}
          balanceDue={receipt.balance_due ?? 0}
          initialPaid={receipt.amount_paid ?? 0}
          receiptDate={receipt.created_at}
          buyerEmail={receipt.buyer_email ?? ''}
          buyerPhone={receipt.buyer_phone ?? ''}
          refreshToken={installmentRefreshToken}
          onClose={() => setInstallmentOpen(false)}
          onPaymentReceiptCreated={(pr, totals) => {
            setReceipt(r => r ? { ...r, amount_paid: totals.amountPaid, balance_due: totals.balanceDue, overpaid: totals.overpaid } : r)
            setPaymentReceipts(prev => [...prev, { ...pr, items: (pr.items as ReceiptItem[]) ?? [] } as FullReceipt])
            if (totals.balanceDue === 0) setActiveReminder(null)
          }}
          onPaymentReceiptRemoved={(prId, totals) => {
            setReceipt(r => r ? { ...r, amount_paid: totals.amountPaid, balance_due: totals.balanceDue, overpaid: totals.overpaid } : r)
            setPaymentReceipts(prev => prev.filter(pr => pr.id !== prId))
          }}
        />
      )}

      {/* Edit items panel */}
      {editItemsOpen && receipt && (
        <EditItems
          receiptId={receipt.id}
          items={receipt.items}
          qtyLabel={(receipt as any).column_labels?.qty || 'Quantity'}
          priceLabel={(receipt as any).column_labels?.price || 'Unit Price'}
          onClose={() => setEditItemsOpen(false)}
          onUpdated={(itemId, values, totals) => {
            setReceipt(r => r ? {
              ...r,
              items: r.items.map(i => i.id === itemId ? { ...i, ...values } : i),
              ...(totals ? { subtotal: totals.subtotal, total_amount: totals.total_amount, balance_due: totals.balance_due, overpaid: totals.overpaid } : {}),
            } : r)
          }}
        />
      )}

      {/* Edit name panel */}
      {editNameOpen && receipt && (
        <EditName
          receiptId={receipt.id}
          currentName={receipt.buyer_name ?? ''}
          onClose={() => setEditNameOpen(false)}
          onUpdated={(buyerName) => {
            setReceipt(r => r ? { ...r, buyer_name: buyerName } : r)
          }}
        />
      )}

      {editReferenceOpen && receipt && (
        <EditReferenceNumber
          receiptId={receipt.id}
          currentValue={receipt.reference_number || receipt.receipt_number}
          label={receipt.reference_number && receipt.reference_number === receipt.receipt_number ? ((receipt as any).reference_label || 'Reference') : 'Receipt No.'}
          onClose={() => setEditReferenceOpen(false)}
          onUpdated={(receiptNumber, referenceNumber) => {
            setReceipt(r => r ? { ...r, receipt_number: receiptNumber, reference_number: referenceNumber } : r)
          }}
        />
      )}

      {/* Edit amount paid panel */}
      {editAmountPaidOpen && receipt && (
        <EditAmountPaid
          receiptId={receipt.id}
          currentAmountPaid={receipt.amount_paid ?? 0}
          onClose={() => setEditAmountPaidOpen(false)}
          onUpdated={(totals) => {
            setReceipt(r => r ? { ...r, amount_paid: totals.amountPaid, balance_due: totals.balanceDue, overpaid: totals.overpaid } : r)
            if (totals.balanceDue === 0) setActiveReminder(null)
          }}
        />
      )}

      {/* Delete receipt panel */}
      {deleteOpen && receipt && (
        <DeleteReceipt
          receiptId={receipt.id}
          receiptNumber={receipt.receipt_number}
          onClose={() => setDeleteOpen(false)}
          onDeleted={() => router.push('/dashboard/receipts/deleted')}
        />
      )}

      {/* Merge into existing receipt panel */}
      {mergeOpen && (
        <div className="bg-white border border-orange-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-ink flex items-center gap-2">
                <GitMerge size={15} className="text-orange-600" />
                Merge into existing receipt
              </p>
              <p className="text-xs text-ink-muted mt-0.5">
                This payment of <strong>₦{Number(receipt.total_amount).toLocaleString('en-NG', { minimumFractionDigits: 2 })}</strong> will be applied to the selected receipt's outstanding balance.
              </p>
            </div>
            <button onClick={() => setMergeOpen(false)} className="text-ink-dim hover:text-ink transition-colors">
              <X size={15} />
            </button>
          </div>

          {/* Search */}
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-dim" />
            <input
              type="text"
              value={mergeSearch}
              onChange={e => searchMergeTargets(e.target.value)}
              placeholder={`Search by customer name (default: ${receipt.buyer_name})`}
              className="w-full pl-8 pr-3 py-2.5 border border-border rounded-lg text-sm text-ink focus:outline-none focus:border-orange-400/60 bg-white"
            />
            {mergeSearching && <Loader2 size={13} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-dim animate-spin" />}
          </div>

          {mergeError && <p className="text-xs text-danger">{mergeError}</p>}

          {/* Results */}
          {mergeResults.length === 0 && !mergeSearching ? (
            <p className="text-sm text-ink-dim text-center py-3">No receipts with outstanding balance found.</p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {mergeResults.map(r => (
                <div key={r.id} className="flex items-center gap-3 px-4 py-3 rounded-lg border border-border bg-surface hover:border-orange-300 transition-colors">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-ink truncate">{r.buyer_name}</p>
                    <p className="text-xs text-ink-muted font-mono">{r.receipt_number} · {new Date(r.transaction_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs text-ink-muted">Balance due</p>
                    <p className="text-sm font-bold text-danger">₦{Number(r.balance_due).toLocaleString('en-NG', { minimumFractionDigits: 2 })}</p>
                  </div>
                  <button
                    onClick={() => mergeInto(r.id)}
                    disabled={!!mergingId}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-600 text-white text-xs font-semibold rounded-lg hover:bg-orange-700 disabled:opacity-50 transition-colors shrink-0"
                  >
                    {mergingId === r.id ? <Loader2 size={11} className="animate-spin" /> : <GitMerge size={11} />}
                    Merge
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="bg-white rounded-xl border border-border px-4 sm:px-5 py-4 space-y-3 sm:space-y-0 sm:flex sm:flex-wrap sm:gap-6">
        <div>
          <p className="text-xs text-ink-dim font-medium mb-0.5">Receipt Type</p>
          <span className="inline-block text-xs font-semibold px-2 py-0.5 rounded-full capitalize" style={{ background: '#e8f5ec', color: '#0d6b1e' }}>
            {receipt.receipt_type}
          </span>
        </div>
        <div>
          <p className="text-xs text-ink-dim font-medium mb-0.5">
            {receipt.reference_number && receipt.reference_number === receipt.receipt_number ? ((receipt as any).reference_label || 'Reference') : 'Receipt Number'}
          </p>
          <p className="font-mono text-sm text-ink">{receipt.receipt_number}</p>
        </div>
        <div>
          <p className="text-xs text-ink-dim font-medium mb-0.5">Verification Code</p>
          <p className="font-mono text-sm text-ink break-all">{receipt.unique_identifier}</p>
        </div>
        <div>
          <p className="text-xs text-ink-dim font-medium mb-0.5">Verify URL</p>
          <a href={verifyUrl} className="text-sm text-forest/70 hover:text-forest break-all transition-colors">{verifyUrl}</a>
        </div>
      </div>

      <div className="flex justify-center">
        <VerificationCard
          receipt={receipt}
          verifiedAt={receipt.created_at}
          method="search"
          parentReceipt={parentReceipt ?? undefined}
          lastPaymentAmount={paymentReceipts.length > 0 ? Number(paymentReceipts[paymentReceipts.length - 1].total_amount) : undefined}
          sellerLogoUrl={sellerLogoUrl}
        />
      </div>

      {paymentReceipts.length > 0 && (
        <div className="bg-white rounded-xl border border-border overflow-hidden">
          <div className="px-4 py-3 border-b border-border flex items-center gap-2">
            <Banknote size={14} className="text-green-600" />
            <p className="text-sm font-semibold text-ink">Payment History</p>
            <span className="ml-auto text-xs text-ink-dim">{paymentReceipts.length} payment{paymentReceipts.length !== 1 ? 's' : ''}</span>
          </div>
          <div className="divide-y divide-border">
            {paymentReceipts.map((pr, idx) => {
              const paidAt = new Date(pr.created_at)
              const dateStr = paidAt.toLocaleDateString('en-NG', { day: '2-digit', month: 'short', year: 'numeric' })
              const timeStr = paidAt.toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit', hour12: true })
              const amount = Number(pr.total_amount)
              const balAfter = Number(pr.balance_due ?? 0)
              return (
                <div key={pr.id} className="flex items-center gap-3 px-4 py-3.5">
                  <div className="flex flex-col items-center shrink-0 w-10">
                    <span className="text-xs font-bold text-green-700">#{idx + 1}</span>
                    <div className="w-px flex-1 bg-border mt-1" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-ink-muted">{dateStr}</span>
                      <span className="text-xs text-ink-dim">·</span>
                      <span className="text-xs text-ink-dim">{timeStr}</span>
                    </div>
                    <Link
                      href={`/dashboard/receipts/${pr.id}`}
                      className="inline-block text-sm font-bold text-green-700 hover:text-green-900 hover:underline mt-0.5"
                    >
                      ₦{amount.toLocaleString('en-NG', { minimumFractionDigits: 2 })} paid →
                    </Link>
                    <p className="text-xs text-ink-muted mt-0.5">
                      {balAfter > 0
                        ? <>Balance remaining: <strong className="text-amber-700">₦{balAfter.toLocaleString('en-NG', { minimumFractionDigits: 2 })}</strong></>
                        : <span className="text-green-700 font-semibold">Balance cleared ✓</span>}
                    </p>
                  </div>
                  <Link
                    href={`/dashboard/receipts/${pr.id}`}
                    className="text-xs text-forest hover:underline flex items-center gap-1 shrink-0"
                  >
                    <ExternalLink size={11} />
                    View
                  </Link>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
