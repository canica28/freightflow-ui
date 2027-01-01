// Domain entity shapes shared across features.

export const LOAD_STATUSES = [
  'Draft',
  'Available',
  'Carrier assigned',
  'Dispatched',
  'Picked up',
  'In transit',
  'Delivered',
  'Cancelled',
] as const

export type LoadStatus = (typeof LOAD_STATUSES)[number]

export const EQUIPMENT_TYPES = [
  'Dry Van',
  'Reefer',
  'Flatbed',
  'Step deck',
  'Double drop',
  'RGN / Lowboy',
  'Straight truck',
  'Cargo van',
  'Curtain side',
  'Conestoga',
  'Tanker',
  'Container / Chassis',
  'Power only',
  'Other',
] as const

export type EquipmentType = (typeof EQUIPMENT_TYPES)[number]

export const FREIGHT_MODES = [
  { value: 'FTL', label: 'FTL', desc: 'Full truckload' },
  { value: 'LTL', label: 'LTL', desc: 'Less than truckload' },
  { value: 'Partial', label: 'Partial', desc: 'Partial truckload' },
  { value: 'Intermodal', label: 'Intermodal', desc: 'Rail / container' },
] as const

export const TRAILER_SIZES = [
  'Not specified',
  '53 ft',
  '48 ft',
  '40 ft',
  '26 ft',
  '20 ft',
  'Other',
] as const

export const SERVICE_LEVELS = [
  'Standard',
  'Expedited',
  'Dedicated',
  'Team service',
  'Guaranteed',
] as const

export const SCHEDULE_TIME_TYPES = [
  'At',
  'By',
  'After',
  'Between',
  'ASAP',
  'FCFS',
  'To Be Confirmed',
] as const

export type ScheduleTimeType = (typeof SCHEDULE_TIME_TYPES)[number]

export const TIMEZONES = [
  'Eastern',
  'Central',
  'Mountain',
  'Pacific',
  'Atlantic',
] as const

export type TimezoneName = (typeof TIMEZONES)[number]

export type UserRole = 'ADMIN' | 'OPERATION_MANAGER' | 'DISPATCHER'

export interface AuthUser {
  id: string
  fullName: string
  email: string
  role: UserRole
}

export interface Employee {
  id: string
  fullName: string
  email: string
  role: UserRole
  active: boolean
  createdAt: string
}

export interface Customer {
  id: string
  name: string
  contact?: string
  phone?: string
  email?: string
  city?: string
  terms?: string
  website?: string | null
  accountSite?: string | null
  creditReviewStatus?: 'Approved' | 'Pending' | 'Hold' | string
  creditLimit?: number
  internalNotes?: string | null
  shippingHours?: string | null
  receivingHours?: string | null
  pickupAppointmentRequired?: boolean
  deliveryAppointmentRequired?: boolean
  createdById?: string | null
  createdByName?: string | null
}

export interface InsuranceCoverage {
  limit?: number | null
  expiry?: string | null
  provider?: string | null
  policyNumber?: string | null
}

export interface CarrierInsurance {
  currency?: 'CAD' | 'USD' | string
  general?: InsuranceCoverage | null
  auto?: InsuranceCoverage | null
  cargo?: InsuranceCoverage | null
}

export interface Carrier {
  id: string
  name: string
  contact?: string
  email?: string
  phone?: string
  equipment?: string
  expiry?: string
  active?: boolean
  dotNumber?: string | null
  mcNumber?: string | null
  reviewStatus?: 'Approved' | 'Pending' | 'Rejected' | string
  safetyRating?: string | null
  overallRisk?: 'Acceptable' | 'Warning' | 'Unacceptable' | string
  authorityRisk?: 'Acceptable' | 'Warning' | 'Unacceptable' | string
  insuranceRisk?: 'Acceptable' | 'Warning' | 'Unacceptable' | string
  safetyRisk?: 'Acceptable' | 'Warning' | 'Unacceptable' | string
  operationRisk?: 'Acceptable' | 'Warning' | 'Unacceptable' | string
  companyRisk?: 'Acceptable' | 'Warning' | 'Unacceptable' | string
  monitorCarrier?: boolean
  reviewComments?: string | null
  insurance?: CarrierInsurance | null
  createdById?: string | null
  createdByName?: string | null
}

export interface Load {
  id: string
  loadNumber?: string | null
  customerId: string
  customer: string
  reference?: string | null
  origin: string
  destination: string
  pickup: string
  pickupTimeType?: ScheduleTimeType | string | null
  pickupTime?: string | null
  pickupTimeTo?: string | null
  pickupTimezone?: TimezoneName | string | null
  delivery: string
  deliveryTimeType?: ScheduleTimeType | string | null
  deliveryTime?: string | null
  deliveryTimeTo?: string | null
  deliveryTimezone?: TimezoneName | string | null
  pickupConfNumber?: string | null
  deliveryConfNumber?: string | null
  equipment: EquipmentType
  commodity: string
  weight: number
  skids?: number | null
  carrierId?: string | null
  carrier?: string | null
  carrierEmail?: string | null
  driverName?: string | null
  driverPhone?: string | null
  status: LoadStatus
  revenue: number
  cost: number
  extra: number
  pod: boolean
  specialInstructions?: string | null
  postingDescription?: string | null
  freightMode?: string | null
  trailerSize?: string | null
  serviceLevel?: string | null
  temperature?: number | null
  tempUnit?: string | null
  reeferType?: string | null
  createdById?: string | null
  createdByName?: string | null
}

export type Shipment = Load

export interface FinanceRecord {
  id: string
  loadId?: string
  amount: number
  currency: string
}

export interface CustomerQuote {
  id: string
  quoteNumber: string
  loadId: string
  loadNumber?: string | null
  customerId: string
  customer: string
  status: 'Pending' | 'Accepted' | 'Declined' | string
  pricingType: 'Contract' | 'Spot' | string
  quoteDate: string
  totalAmount: number
  currency: string
  contactName?: string | null
  notes?: string | null
}

export interface CarrierQuote {
  id: string
  quoteNumber: string
  loadId: string
  loadNumber?: string | null
  carrierId: string
  carrier: string
  carrierEquipment?: string | null
  carrierTotal: number
  currency: string
  estimatedTransitDays?: number | null
  accepted: boolean
  networkType: 'Private' | 'Public' | string
  notes?: string | null
}

export interface Billing {
  id: string
  billingNumber: string
  loadId: string
  loadNumber?: string | null
  customerId: string
  customer: string
  billingType: 'Invoice' | 'Credit Memo' | string
  billingDate: string
  dueDate?: string | null
  totalAmount: number
  amountPaid: number
  balance: number
  currency: string
  status: 'Draft' | 'Sent' | 'Paid' | 'Void' | string
  notes?: string | null
}

export interface Payable {
  id: string
  payableNumber: string
  loadId: string
  loadNumber?: string | null
  carrierId: string
  carrier: string
  settlementStatus:
    | 'Pending'
    | 'Documents Requested'
    | 'Documents Received'
    | 'Approved for Payment'
    | 'Paid'
    | string
  vendorInvoiceNumber?: string | null
  vendorInvoiceDate?: string | null
  paymentTerms?: string | null
  agreedTotal: number
  settlementTotal: number
  variance: number
  varianceReason?: string | null
  varianceDescription?: string | null
  currency: string
}
