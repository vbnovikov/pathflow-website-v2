export const acquisitionEvents = [
  {
    title: 'Lead reactivated',
    detail: 'Dormant contact entered outreach',
    time: '09:12',
    icon: 'M4 11a8 8 0 1 1 2 6 M4 5v6h6 M12 8v4l3 2',
    outcome: false,
  },
  {
    title: 'Customer replied',
    detail: 'Inbound SMS received',
    time: '09:14',
    icon: 'M20 11a8 8 0 0 1-8 8 9 9 0 0 1-3.5-.7L4 20l1.7-4.5A9 9 0 0 1 5 12a8 8 0 0 1 15-1Z M8 12h8',
    outcome: true,
  },
  {
    title: 'Qualified lead',
    detail: 'Service needs and timing confirmed',
    time: '09:16',
    icon: 'M14 20H4v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 3 1 M13 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z M15 17l2 2 4-4',
    outcome: true,
  },
  {
    title: 'Appointment booked',
    detail: 'Consultation added to the calendar',
    time: '09:19',
    icon: 'M4 9h16 M8 3v4 M16 3v4 M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z M9 14l2 2 4-4',
    outcome: true,
  },
  {
    title: 'Human handoff ready',
    detail: 'Conversation routed to the team',
    time: '09:21',
    icon: 'M4 7h15l-3-3 M19 7l-3 3 M20 17H5l3-3 M5 17l3 3',
    outcome: false,
  },
  {
    title: 'Follow-up scheduled',
    detail: 'Reminder queued for tomorrow',
    time: '09:24',
    icon: 'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z M12 7v5l3 2',
    outcome: false,
  },
  {
    title: 'CRM updated',
    detail: 'Lead stage and notes synced',
    time: '09:27',
    icon: 'M19 6c0 1.7-3.1 3-7 3S5 7.7 5 6s3.1-3 7-3 7 1.3 7 3Z M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6 M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3',
    outcome: true,
  },
] as const;

export const visibleEventCount = 3;
