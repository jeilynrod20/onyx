/* Zona horaria, ilustraciones e idioma. */
'use strict';

/* ---------- zona horaria ---------- */
// Devuelve una fecha cuyos campos locales muestran la hora de la zona elegida.
function toZone(d) {
  const tz = S.settings.timezone;
  if (!tz) return d;
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })
      .formatToParts(d).map(x => [x.type, +x.value]));
    return new Date(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  } catch (e) { return d; } // zona desconocida: se usa la del dispositivo
}
const ahora = () => toZone(new Date());

/* ---------- ilustraciones (originales) ---------- */
const svg = body => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' fill='none' stroke-linejoin='round' stroke-linecap='round'>${body}</svg>`);
const ART = {
  pantera: svg("<path d='M50 6 88 28v44L50 94 12 72V28Z' stroke='#8b5cf6' stroke-width='2'/><path d='M24 26 40 36h20l16-10-3 30-13 18-10 8-10-8-13-18Z' stroke='#a78bfa' stroke-width='2.5'/><path d='M31 48l13 4-3 5-8-3Zm38 0-13 4 3 5 8-3Z' fill='#22d3ee'/><path d='M45 68h10l-5 6Z' fill='#a78bfa'/>"),
  circuito: svg("<path d='M8 20h30l12 12h42M8 50h20l14 14h22l10-10h18M8 80h40l10-10h34M50 32v20' stroke='#8b5cf6' stroke-width='2'/><g fill='#22d3ee'><circle cx='8' cy='20' r='4'/><circle cx='92' cy='32' r='4'/><circle cx='50' cy='52' r='4'/><circle cx='92' cy='54' r='4'/><circle cx='8' cy='80' r='4'/></g>"),
  orbita: svg("<circle cx='50' cy='50' r='13' fill='#8b5cf6'/><ellipse cx='50' cy='50' rx='44' ry='18' stroke='#22d3ee' stroke-width='2' transform='rotate(-25 50 50)'/><ellipse cx='50' cy='50' rx='36' ry='36' stroke='#a78bfa' stroke-width='1' stroke-dasharray='2 6'/><circle cx='88' cy='32' r='4' fill='#22d3ee'/>")
};
function artImg() {
  const s = S.settings;
  const src = s.art === 'propia' ? (/^data:image\/(jpeg|png|webp);base64,/.test(s.artImage || '') ? s.artImage : '') : ART[s.art || 'pantera'] || '';
  return src ? `<img class="art" src="${esc(src)}" alt="">` : '';
}

/* ---------- idioma ---------- */
const locale = () => S.settings.lang === 'en' ? 'en-US' : 'es-DO';
const EN = {
  'Mi día': 'My day', 'Personal': 'Personal', 'Herramientas': 'Tools', 'Sistema': 'System', 'Inicio': 'Home', 'Tareas': 'Tasks', 'Calendario': 'Calendar', 'Diarias': 'Dailies', 'Gym': 'Gym',
  'Hábitos': 'Habits', 'Finanzas': 'Finance', 'Metas': 'Goals', 'Mi espacio': 'My space', 'Asistente IA': 'AI assistant', 'Tecnología': 'Tech', 'Correo': 'Mail', 'Ajustes': 'Settings',
  'Pendientes': 'Pending', 'Completadas hoy': 'Done today', 'Gym de hoy': 'Gym today', 'Descanso': 'Rest', 'Para hoy': 'For today', 'Próximos 14 días': 'Next 14 days', 'Post-its': 'Sticky notes',
  'Cuenta regresiva': 'Countdown', 'Tareas completadas (7 días)': 'Tasks done (7 days)', 'Accesos directos': 'Shortcuts', 'Hábitos de hoy': "Today's habits", 'Próximos pagos': 'Upcoming payments', 'Mis metas': 'My goals',
  '+ Tarea': '+ Task', '+ Evento': '+ Event', '+ Nota': '+ Note', '+ Fecha': '+ Date', '+ Acceso': '+ Shortcut', '+ Hábito': '+ Habit', '+ Pago': '+ Payment', '+ Deuda': '+ Debt', '+ Meta': '+ Goal', '+ Juego': '+ Game',
  '+ Categoría': '+ Category', '+ Ejercicio': '+ Exercise', '+ Rutina': '+ Routine', '+ Movimiento': '+ Entry', '+ Entrada': '+ Entry', '+ Prompt': '+ Prompt', '+ Checklist': '+ Checklist',
  'Guardar': 'Save', 'Cancelar': 'Cancel', 'Eliminar': 'Delete', 'Cerrar': 'Close', 'Ver': 'View', 'Editar': 'Edit', 'Usar': 'Use', 'Copiar': 'Copy', 'Borrar': 'Clear', 'Pagar': 'Pay', 'Abonar': 'Add funds', 'Definir': 'Set', 'Cambiar': 'Change',
  'Hoy': 'Today', 'Semana': 'Week', 'Mes': 'Month', 'Día': 'Day', 'Historial': 'History', 'Todas': 'All', 'Todo': 'All', 'Categorías': 'Categories', 'Mañana': 'Morning', 'Noche': 'Night', 'Libre': 'Free', 'Rachas y estadísticas': 'Streaks and stats',
  'Cambiar día': 'Change day', 'Historial (4 semanas)': 'History (4 weeks)', 'Importar y exportar (.ics)': 'Import and export (.ics)', 'Exportar mis eventos': 'Export my events',
  'Cumplimiento (7 días)': 'Completion (7 days)', 'Mes e historial': 'Month and history', 'Ingresos': 'Income', 'Gastos': 'Expenses', 'Ahorro': 'Savings', 'Disponible': 'Available', 'Presupuesto mensual': 'Monthly budget',
  'Gastos por categoría': 'Expenses by category', 'Fijos y variables': 'Fixed and variable', 'Fijos': 'Fixed', 'Variables': 'Variable', 'Ingresos y gastos (6 meses)': 'Income and expenses (6 months)', 'Ver cifras': 'Show figures',
  'Metas de ahorro': 'Savings goals', 'Deudas y cuotas': 'Debts', 'Movimientos del mes': "This month's entries", 'Exportar CSV': 'Export CSV',
  'Metas y Wishlist': 'Goals and wishlist', 'Vision Board': 'Vision board', 'Meta personal': 'Personal goal', 'Viaje': 'Trip', 'Wishlist': 'Wishlist', 'Proyecto': 'Project', 'Logradas': 'Achieved', 'Lograda': 'Done', 'Reabrir': 'Reopen',
  'Cumpleaños y aniversarios': 'Birthdays and anniversaries', 'Recuerdos, cartas y diario': 'Memories, letters and journal', 'Recuerdo': 'Memory', 'Carta o mensaje': 'Letter', 'Diario': 'Journal',
  'Asistente': 'Assistant', 'Preguntar aquí': 'Ask here', 'Guardar prompt': 'Save prompt', 'Mis prompts': 'My prompts', 'Respuestas favoritas': 'Favorite answers', 'Chat integrado con Gemini': 'Built-in Gemini chat', 'Guardar clave': 'Save key', 'Quitar clave': 'Remove key',
  'Calculadora de subredes': 'Subnet calculator', 'Unidades de almacenamiento': 'Storage units', 'Tiempo de transferencia': 'Transfer time', 'Generador de contraseñas': 'Password generator', 'Generar': 'Generate', 'Símbolos': 'Symbols', 'Checklists': 'Checklists', 'Exportar reporte': 'Export report', 'Reiniciar': 'Reset',
  'Conectar Gmail': 'Connect Gmail', 'Actualizar': 'Refresh', 'Desconectar': 'Disconnect', 'Resumir con IA': 'Summarize with AI', 'Recordármelo': 'Remind me', 'Abrir en Gmail': 'Open in Gmail', 'Sin leer': 'Unread', 'Importantes': 'Important', 'Destacados': 'Starred', 'Recibidos': 'Inbox',
  'Apariencia': 'Appearance', 'Tema': 'Theme', 'Oscuro': 'Dark', 'Claro': 'Light', 'Fondo': 'Background', 'Hexagonal': 'Hexagonal', 'Punteado': 'Dotted', 'Cuadriculado': 'Grid', 'Liso': 'Plain', 'Intensidad del patrón': 'Pattern intensity', 'Tamaño del patrón': 'Pattern size', 'Tipografía': 'Font',
  'Ilustración': 'Illustration', 'Imagen propia': 'My own image', 'Ninguna': 'None', 'Idioma': 'Language', 'Zona horaria': 'Time zone', 'La del dispositivo': 'Device default',
  'Identidad y módulos': 'Identity and modules', 'Tu nombre': 'Your name', 'Frase': 'Motto', 'Respaldo': 'Backup', 'Descargar respaldo': 'Download backup', 'Restaurar:': 'Restore:', 'Borrar los datos de este dispositivo': "Erase this device's data", 'Google Drive': 'Google Drive', 'Conectar y sincronizar': 'Connect and sync', 'Avisos': 'Alerts', 'Activar avisos': 'Turn on alerts', 'Notificaciones': 'Notifications',
  'Título': 'Title', 'Fecha': 'Date', 'Hora': 'Time', 'Prioridad': 'Priority', 'Alta': 'High', 'Media': 'Medium', 'Baja': 'Low', 'Categoría': 'Category', 'Repetición': 'Repeat', 'No se repite': 'Does not repeat', 'Cada día': 'Daily', 'Cada semana': 'Weekly', 'Cada mes': 'Monthly', 'Cada año': 'Yearly',
  'Color': 'Color', 'Nombre': 'Name', 'Recordatorio': 'Reminder', 'Tipo': 'Type', 'Monto (RD$)': 'Amount (RD$)', 'Descripción': 'Description', 'Plazo': 'Term', 'Notas': 'Notes', 'Texto': 'Text', 'Gasto': 'Expense', 'Ingreso': 'Income',
  'Nada pendiente para hoy.': 'Nothing pending today.', 'Sin eventos ni vencimientos.': 'No events or due dates.', 'Sin notas.': 'No notes.', 'Sin vencimientos.': 'No due dates.', 'Todo al día.': 'All caught up.', 'Sin resultados.': 'No results.', 'No hay tareas en esta vista.': 'No tasks in this view.', 'Libre.': 'Free.',
  'Sin juegos.': 'No games.', 'Sin hábitos para hoy.': 'No habits for today.', 'Sin metas activas.': 'No active goals.', 'Ilustración, idioma y hora': 'Illustration, language and time',
  'Buscar tareas, eventos, notas…':'Search tasks, events, notes…', 'Menú': 'Menu', 'Escribe tu consulta…': 'Type your question…'
};
// Frases con cifras o nombres.
const EN_PATTERNS = [
  [/^Buenos días(.*)$/, 'Good morning$1'], [/^Buenas tardes(.*)$/, 'Good afternoon$1'], [/^Buenas noches(.*)$/, 'Good evening$1'],
  [/^(\d+) tareas para hoy · (\d+) diarias por hacer · descanso de gym$/, 'Tasks today: $1 · dailies left: $2 · gym rest day'],
  [/^(\d+) tareas para hoy · (\d+) diarias por hacer · (.*)$/, 'Tasks today: $1 · dailies left: $2 · $3'],
  [/^Progreso de la semana: (.*)$/, 'Week progress: $1'], [/^(\d+) logradas de (\d+)$/, '$1 of $2 achieved']
];
function english(text) {
  const t = text.trim();
  if (!t) return text;
  const hit = EN[t] ?? EN_PATTERNS.reduce((out, [re, to]) => out ?? (re.test(t) ? t.replace(re, to) : null), null);
  return hit === null || hit === undefined ? text : text.replace(t, () => hit);
}
// No se toca lo que escribió la persona.
const OWN_TEXT = '.title,.grow,.memo,.clip,.post,.msg,h3,textarea,.secret,.motto,.brand';
function translate(node) {
  if (node.nodeType === 3) {
    if (!node.parentElement?.closest(OWN_TEXT)) { const to = english(node.nodeValue); if (to !== node.nodeValue) node.nodeValue = to; }
    return;
  }
  if (node.nodeType !== 1) return;
  for (const a of ['placeholder', 'aria-label']) if (node.hasAttribute(a)) node.setAttribute(a, english(node.getAttribute(a)));
  node.childNodes.forEach(translate);
}
function startLanguage() {
  if (S.settings.lang !== 'en') return;
  document.documentElement.lang = 'en';
  translate(document.body);
  new MutationObserver(list => list.forEach(m => m.addedNodes.forEach(translate))).observe(document.body, { childList: true, subtree: true });
}
