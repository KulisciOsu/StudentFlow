import { useState } from 'react'
import type { DashboardData } from '../../../services/dashboard/dashboardApi'
import { calendarEvents, eventsByDate, formatCalendarDate, formatCalendarMonth, monthCells, shiftMonth } from './calendarDates'
import type { CalendarFilter } from './calendarDates'
import './DashboardCalendar.scss'

type CalendarProps = {
  data: DashboardData
  today: string
  onOpenProject: (id: number) => void
}
const filters: { value: CalendarFilter; label: string }[] = [
  { value: 'all', label: 'Vše' }, { value: 'tasks', label: 'Úkoly' }, { value: 'projects', label: 'Projekty' },
]
const week = ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne']

/** Měsíční kalendář termínů s filtrem a detailem vybraného dne. */
export function DashboardCalendar({ data, today, onOpenProject }: CalendarProps) {
  const [month, setMonth] = useState(today.slice(0, 7))
  const [selected, setSelected] = useState<string | null>(today)
  const [filter, setFilter] = useState<CalendarFilter>('all')
  const grouped = eventsByDate(calendarEvents(data, today), filter)
  const selectedEvents = selected ? grouped.get(selected) ?? [] : []

  function navigateMonth(delta: number) {
    setMonth(value => shiftMonth(value, delta))
    setSelected(null)
  }

  return <section className="overview__panel dashboard-calendar" aria-labelledby="calendar-title">
    <div className="overview__panel-heading">
      <h3 id="calendar-title">Kalendář termínů</h3>
      <button type="button" className="dashboard-calendar__today" onClick={() => { setMonth(today.slice(0, 7)); setSelected(today) }}>Dnes</button>
    </div>
    <div className="overview__tabs dashboard-calendar__filters" role="group" aria-label="Filtr kalendáře">
      {filters.map(item => <button key={item.value} type="button" aria-pressed={filter === item.value} onClick={() => setFilter(item.value)}>{item.label}</button>)}
    </div>
    <div className="dashboard-calendar__month">
      <button type="button" aria-label="Předchozí měsíc" onClick={() => navigateMonth(-1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg></button>
      <strong aria-live="polite">{formatCalendarMonth(month)}</strong>
      <button type="button" aria-label="Následující měsíc" onClick={() => navigateMonth(1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg></button>
    </div>
    <div className="dashboard-calendar__grid" role="group" aria-label="Dny v měsíci">
      {week.map(day => <span className="dashboard-calendar__weekday" key={day}>{day}</span>)}
      {monthCells(month).map((date, index) => {
        if (!date) return <span aria-hidden="true" key={`empty:${index}`} />
        const events = grouped.get(date) ?? []
        const kinds = [...new Set(events.map(event => event.overdue ? 'overdue' : event.kind))]
        return <button type="button" key={date} className="dashboard-calendar__day"
          aria-label={`${formatCalendarDate(date)}, počet termínů: ${events.length}`}
          aria-current={date === today ? 'date' : undefined} aria-pressed={date === selected}
          onClick={() => setSelected(date)}>
          <span>{Number(date.slice(-2))}</span>
          <span className="dashboard-calendar__dots" aria-hidden="true">{kinds.map(kind => <span key={kind} className={`dashboard-calendar__dot dashboard-calendar__dot--${kind}`} />)}</span>
        </button>
      })}
    </div>
    <div className="dashboard-calendar__legend" aria-label="Legenda termínů">
      <span><i className="dashboard-calendar__dot dashboard-calendar__dot--task" /> Úkol</span>
      <span><i className="dashboard-calendar__dot dashboard-calendar__dot--project" /> Projekt</span>
      <span><i className="dashboard-calendar__dot dashboard-calendar__dot--overdue" /> Úkol po termínu</span>
    </div>
    <div className="dashboard-calendar__detail" aria-live="polite">
      {selected ? <>
        <h4>{formatCalendarDate(selected)}</h4>
        {selectedEvents.length === 0 ? <p>Na tento den nejsou žádné termíny.</p> : <ul>
          {selectedEvents.map(event => <li key={event.id}>
            <span className={`dashboard-calendar__dot dashboard-calendar__dot--${event.overdue ? 'overdue' : event.kind}`} aria-hidden="true" />
            <div>
              <button type="button" className="overview__link" onClick={() => onOpenProject(event.projectId)}>{event.name}</button>
              <small>{event.kind === 'project' ? 'Odevzdání projektu' : 'Úkol'} · {event.context}</small>
              {event.overdue && <small className="dashboard-calendar__late">Po termínu</small>}
              {event.kind === 'project' && event.date < today && <small>Termín uplynul</small>}
            </div>
          </li>)}
        </ul>}
      </> : <p>Vyberte den pro zobrazení termínů.</p>}
    </div>
  </section>
}
