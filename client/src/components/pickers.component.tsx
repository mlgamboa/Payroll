import { lazy, Suspense, useRef, useState } from "react";
import { fromDate, getLocalTimeZone, parseDate, parseTime, toCalendarDate } from "@internationalized/date";
import { CalendarDays, X } from "lucide-react";
import { DateField, DateInput, DateSegment, Label, TimeField } from "react-aria-components";
import "react-day-picker/style.css";
import { todayDate } from "./ui.component";

const DayPicker = lazy(() => import("react-day-picker").then(({ DayPicker }) => ({ default: DayPicker })));

interface DatePickerProps {
  label: string;
  name?: string;
  required?: boolean;
  defaultValue?: string;
  value?: string;
  disabled?: boolean;
  onChange?: (date: string) => void;
}

export function DatePicker({ label, name, required, defaultValue = "", value, onChange, disabled }: DatePickerProps) {
  const [local, setLocal] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const date = value ?? local;
  const today = todayDate();
  const selected = date ? new Date(`${date}T12:00:00`) : undefined;

  function choose(next: string) {
    if (value === undefined) setLocal(next);
    else if (next && next !== value) onChange?.(next);
  }

  return (
    <div className="field">
      <DateField className="field" name={name} isRequired={required} isDisabled={disabled} value={date ? parseDate(date) : null}
        onChange={(next) => choose(next?.toString() ?? "")}>
        <Label>{label}</Label>
        <div className="picker-input">
          <DateInput>{(segment) => <DateSegment segment={segment} />}</DateInput>
          <button type="button" aria-label={`Choose ${label}`} aria-haspopup="dialog"
            onClick={() => { setOpen(true); dialog.current?.showModal(); }}>
            <CalendarDays size={18} />
          </button>
        </div>
      </DateField>
      <dialog ref={dialog} aria-label={label} className="calendar-dialog"
        onClose={(event) => { event.stopPropagation(); setOpen(false); }}>
        {open && <>
          <div className="heading">
            <strong>{label}</strong>
            <button type="button" className="secondary" aria-label="Close calendar" onClick={() => dialog.current?.close()}>
              <X size={16} />
            </button>
          </div>
          <Suspense fallback={<p role="status">Loading calendar…</p>}>
            <DayPicker mode="single" required selected={selected} defaultMonth={selected ?? new Date(`${today}T12:00:00`)}
              today={new Date(`${today}T12:00:00`)} captionLayout="dropdown"
              endMonth={new Date(Number(today.slice(0, 4)) + 100, 11)}
              onSelect={(day) => {
                dialog.current?.close();
                choose(toCalendarDate(fromDate(day, getLocalTimeZone())).toString());
              }} />
          </Suspense>
          <button className="secondary" type="button" onClick={() => { dialog.current?.close(); choose(today); }}>Today</button>
        </>}
      </dialog>
    </div>
  );
}

export function TimePicker({ label, value, onChange, disabled, showLabel }: {
  label: string;
  value: string;
  onChange: (time: string) => void;
  disabled?: boolean;
  showLabel?: boolean;
}) {
  return (
    <TimeField className="field" aria-label={showLabel ? undefined : label} isDisabled={disabled} hourCycle={12} granularity="minute"
      value={value ? parseTime(value) : null} onChange={(time) => onChange(time?.toString().slice(0, 5) ?? "")}>
      {showLabel && <Label>{label}</Label>}
      <DateInput className="picker-input">{(segment) => <DateSegment segment={segment} />}</DateInput>
    </TimeField>
  );
}
