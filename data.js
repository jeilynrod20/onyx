/* Datos iniciales genéricos. Lo personal no va en el código: se carga con
   "Restaurar" en Ajustes y viaja entre dispositivos por tu Drive. */
'use strict';
function seedState() {
  // t = 0: una semilla nunca pisa un cambio hecho por la persona.
  return {
    version: 1,
    settings: { name: '', project: 'ONYX', motto: '', theme: 'dark', pattern: 'hex', intensity: 45, psize: 56, font: 'ejecutiva', hidden: [], t: 0 },
    games: [],
    gym: [],
    categories: [
      { id: 'personal', name: 'Personal', color: '#a78bfa', t: 0 },
      { id: 'gym', name: 'Gym', color: '#34d399', t: 0 },
      { id: 'gaming', name: 'Gaming', color: '#22d3ee', t: 0 }
    ],
    links: [
      ['claude', 'Claude', 'https://claude.ai/'], ['gemini', 'Gemini', 'https://gemini.google.com/'],
      ['drive', 'Google Drive', 'https://drive.google.com/'], ['gcal', 'Google Calendar', 'https://calendar.google.com/'],
      ['gmail', 'Gmail', 'https://mail.google.com/'], ['youtube', 'YouTube', 'https://www.youtube.com/']
    ].map(([id, name, url]) => ({ id, name, url, t: 0 })),
    tasks: [], events: [], notes: [], countdowns: [], habits: [], tx: [], bills: [], debts: [], savings: [], goals: [], memories: [], dates: [], prompts: [], favorites: [],
    checklists: [
      ['pc-nueva', 'Preparar un equipo nuevo', 'Actualizar Windows y controladores\nUnir al dominio o cuenta correspondiente\nInstalar antivirus y verificar que actualiza\nInstalar programas base\nConfigurar impresoras\nProbar red e internet\nConfigurar respaldo\nRegistrar en el inventario oficial\nEntregar y confirmar con quien lo usa'],
      ['diagnostico', 'Diagnóstico de red', 'Revisar cable o señal wifi\nComprobar la dirección IP (ipconfig /all)\nPing a la puerta de enlace\nPing a una IP externa\nProbar resolución DNS (nslookup)\nRevisar proxy y firewall\nReiniciar el adaptador\nDocumentar la solución en el ticket'],
      ['baja', 'Baja de una cuenta', 'Confirmar la solicitud por el canal oficial\nDeshabilitar la cuenta\nCambiar la contraseña\nQuitar grupos y accesos\nRevocar sesiones y VPN\nRespaldar la información necesaria\nRecuperar equipos y licencias\nCerrar el ticket']
    ].map(([id, title, text]) => ({ id, title, text, t: 0 })),
    checks: {}
  };
}
