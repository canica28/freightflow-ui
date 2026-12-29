import type { LoadStatus } from '../types'

function variantClass(status: string): string {
  if (
    status === 'In transit' ||
    status === 'Picked up' ||
    status === 'Logged' ||
    status === 'Documents Requested' ||
    status === 'Documents Received'
  ) {
    return 'ff-tag ff-tag-transit'
  }
  if (
    status === 'Delivered' ||
    status === 'Active' ||
    status === 'Sent' ||
    status === 'Accepted' ||
    status === 'Paid' ||
    status === 'Approved for Payment'
  ) {
    return 'ff-tag ff-tag-delivered'
  }
  if (status === 'Available' || status === 'Failed' || status === 'Pending') {
    return 'ff-tag ff-tag-available'
  }
  if (status === 'Carrier assigned' || status === 'Dispatched') return 'ff-tag ff-tag-assigned'
  return 'ff-tag'
}

export function StatusTag({ status }: { status: LoadStatus | string }) {
  return <span className={variantClass(status)}>{status}</span>
}
