import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getEffectiveUserId } from '@/lib/effective-user'
import { hashOtp } from '@/lib/otp-utils'

// POST — verify both codes, then apply the pending reference number change for
// real. When the field doubles as the receipt number (the two already match),
// both columns are kept in sync; otherwise only reference_number changes.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const body = await req.json().catch(() => ({}))
  const emailCode = String(body?.emailCode ?? '').replace(/\D/g, '').trim()
  const phoneCode = String(body?.phoneCode ?? '').replace(/\D/g, '').trim()

  const db = createAdminClient()
  const userId = await getEffectiveUserId(db, user)

  const { data: otp } = await db
    .from('receipt_reference_edit_otps')
    .select('*')
    .eq('user_id', userId)
    .eq('receipt_id', id)
    .maybeSingle()

  if (!otp) return NextResponse.json({ error: 'Code expired or not requested. Please try again.' }, { status: 400 })

  if (new Date(otp.expires_at) < new Date()) {
    await db.from('receipt_reference_edit_otps').delete().eq('id', otp.id)
    return NextResponse.json({ error: 'Code has expired. Please request a new one.' }, { status: 400 })
  }
  if (otp.attempts >= 5) {
    return NextResponse.json({ error: 'Too many failed attempts. Please request a new code.' }, { status: 429 })
  }

  const needsEmail = !!otp.email_code_hash
  const needsPhone = !!otp.phone_code_hash
  if (needsEmail && emailCode.length !== 6) return NextResponse.json({ error: 'Enter the 6-digit code sent to your email.' }, { status: 400 })
  if (needsPhone && phoneCode.length !== 6) return NextResponse.json({ error: 'Enter the 6-digit code sent to your phone.' }, { status: 400 })

  const emailOk = !needsEmail || hashOtp(emailCode) === otp.email_code_hash
  const phoneOk = !needsPhone || hashOtp(phoneCode) === otp.phone_code_hash

  if (!emailOk || !phoneOk) {
    await db.from('receipt_reference_edit_otps').update({ attempts: otp.attempts + 1 }).eq('id', otp.id)
    const which = !emailOk && !phoneOk ? 'codes' : !emailOk ? 'email code' : 'phone code'
    return NextResponse.json({ error: `Incorrect ${which}.` }, { status: 400 })
  }

  const { data: receipt } = await db
    .from('receipts')
    .select('receipt_number, reference_number')
    .eq('id', id)
    .eq('user_id', userId)
    .single()
  if (!receipt) return NextResponse.json({ error: 'Receipt not found.' }, { status: 404 })

  const synced = receipt.reference_number && receipt.reference_number === receipt.receipt_number
  const updatePayload = synced
    ? { reference_number: otp.new_reference_number, receipt_number: otp.new_reference_number }
    : { reference_number: otp.new_reference_number }

  const { data: updated, error } = await db
    .from('receipts')
    .update(updatePayload)
    .eq('id', id)
    .eq('user_id', userId)
    .select('receipt_number, reference_number')
    .single()

  if (error || !updated) return NextResponse.json({ error: 'Receipt not found.' }, { status: 404 })

  await db.from('receipt_reference_edit_otps').delete().eq('id', otp.id)

  return NextResponse.json({ ok: true, receiptNumber: updated.receipt_number, referenceNumber: updated.reference_number })
}
