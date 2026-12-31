import { SCHEDULE_TIME_TYPES } from '../types'
import type { ScheduleTimeType } from '../types'

const NO_TIME_TYPES: readonly string[] = ['ASAP', 'FCFS', 'To Be Confirmed']

export interface ScheduleRowProps {
  label: string
  date: string
  timeType: ScheduleTimeType
  time: string
  timeTo: string
  required?: boolean
  onDateChange: (value: string) => void
  onTimeTypeChange: (value: ScheduleTimeType) => void
  onTimeChange: (value: string) => void
  onTimeToChange: (value: string) => void
}

export function ScheduleRow({
  label,
  date,
  timeType,
  time,
  timeTo,
  required,
  onDateChange,
  onTimeTypeChange,
  onTimeChange,
  onTimeToChange,
}: ScheduleRowProps) {
  const needsTime = !NO_TIME_TYPES.includes(timeType)
  const isBetween = timeType === 'Between'

  return (
    <div className="ff-schedule-row">
      <span className="ff-schedule-label">{label}</span>

      <input
        type="date"
        className="ff-input"
        aria-label={`${label} date`}
        required={required}
        value={date}
        onChange={(e) => onDateChange(e.target.value)}
      />

      <select
        className="ff-select"
        aria-label={`${label} time type`}
        value={timeType}
        onChange={(e) => {
          const next = e.target.value as ScheduleTimeType
          onTimeTypeChange(next)
          if (NO_TIME_TYPES.includes(next)) {
            onTimeChange('')
            onTimeToChange('')
          } else if (next !== 'Between') {
            onTimeToChange('')
          }
        }}
      >
        {SCHEDULE_TIME_TYPES.map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </select>

      {needsTime ? (
        <div className="ff-schedule-times">
          <input
            type="time"
            className="ff-input"
            aria-label={`${label} time`}
            value={time}
            onChange={(e) => onTimeChange(e.target.value)}
          />
          {isBetween ? (
            <>
              <span className="ff-muted">to</span>
              <input
                type="time"
                className="ff-input"
                aria-label={`${label} end time`}
                value={timeTo}
                onChange={(e) => onTimeToChange(e.target.value)}
              />
            </>
          ) : null}
        </div>
      ) : (
        <span className="ff-muted" style={{ fontSize: 12 }}>
          No fixed time
        </span>
      )}

      <span className="ff-muted" style={{ fontSize: 12, fontWeight: 600 }}>
        EST
      </span>
    </div>
  )
}
