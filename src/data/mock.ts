import type { Appliance, Client, CompanySettings, Quote, Repair } from '../types'

// Datos de prueba para navegar por la app sin Supabase.
// Las fechas son relativas a hoy para que el inicio parezca siempre "vivo".

const daysAgo = (d: number, h = 10) => {
  const date = new Date()
  date.setDate(date.getDate() - d)
  date.setHours(h, 0, 0, 0)
  return date.toISOString()
}

export const mockCompany: CompanySettings = {
  name: 'Reparaciones Martínez',
  taxId: '12345678Z',
  phone: '600 000 001',
  email: 'taller@example.com',
  address: 'C/ de Llucmajor 12, 08042 Barcelona',
  defaultVat: 21,
}

export const mockClients: Client[] = [
  { id: 'c1', name: 'Marta Puig Soler', phone: '600 000 002', email: 'marta.puig@example.com', address: 'C/ de Pi i Molist 45, 3º 2ª', postalCode: '08016', city: 'Barcelona', notes: 'Llamar antes de ir. Portero automático no funciona.', createdAt: daysAgo(120) },
  { id: 'c2', name: 'Jordi Ferrer Vidal', phone: '600 000 003', address: 'Pg. Fabra i Puig 210, 1º 1ª', postalCode: '08031', city: 'Barcelona', createdAt: daysAgo(90) },
  { id: 'c3', name: 'Carmen López García', phone: '600 000 004', email: 'carmenlg@example.com', address: 'Av. Meridiana 380, 6º 4ª', postalCode: '08027', city: 'Barcelona', notes: 'Solo mañanas.', createdAt: daysAgo(75) },
  { id: 'c4', name: 'Bar Can Pep', phone: '600 000 005', email: 'canpep@example.com', address: 'C/ de Felip II 88', postalCode: '08027', city: 'Barcelona', notes: 'Cliente de empresa. Pedir factura a nombre de Can Pep SL.', createdAt: daysAgo(60) },
  { id: 'c5', name: 'Antonio Ruiz Martín', phone: '600 000 006', address: 'C/ Major 14', postalCode: '08921', city: 'Santa Coloma de Gramenet', createdAt: daysAgo(40) },
  { id: 'c6', name: 'Laia Serra Font', phone: '600 000 007', email: 'laia.serra@example.com', address: 'C/ de Fabra i Puig 31, bajos', postalCode: '08030', city: 'Barcelona', createdAt: daysAgo(25) },
  { id: 'c7', name: 'Francisco Gil Navarro', phone: '600 000 008', address: 'Rbla. de Badal 102, 2º 1ª', postalCode: '08014', city: 'Barcelona', createdAt: daysAgo(12) },
  { id: 'c8', name: 'Núria Camps Roca', phone: '600 000 009', address: 'C/ de Vilapicina 7', postalCode: '08031', city: 'Barcelona', createdAt: daysAgo(3) },
]

export const mockAppliances: Appliance[] = [
  { id: 'a1', clientId: 'c1', type: 'Lavadora', brand: 'Bosch', model: 'Serie 6 WAU28T64ES', serialNumber: 'FD9804 12345', purchaseDate: '2021-05-14', createdAt: daysAgo(120) },
  { id: 'a2', clientId: 'c1', type: 'Lavavajillas', brand: 'Balay', model: '3VS506BP', createdAt: daysAgo(30) },
  { id: 'a3', clientId: 'c2', type: 'Frigorífico', brand: 'Samsung', model: 'RB34T602ESA', serialNumber: '0B8K4ABT500123', createdAt: daysAgo(90) },
  { id: 'a4', clientId: 'c3', type: 'Horno', brand: 'Teka', model: 'HSB 630', createdAt: daysAgo(75) },
  { id: 'a5', clientId: 'c4', type: 'Lavavajillas industrial', brand: 'Fagor', model: 'CO-402', notes: 'Equipo de barra. Revisar descalcificador.', createdAt: daysAgo(60) },
  { id: 'a6', clientId: 'c4', type: 'Cafetera', brand: 'La Marzocco', model: 'Linea Classic 2G', createdAt: daysAgo(60) },
  { id: 'a7', clientId: 'c5', type: 'Secadora', brand: 'LG', model: 'RH90V9AV2N', purchaseDate: '2022-11-02', createdAt: daysAgo(40) },
  { id: 'a8', clientId: 'c6', type: 'Lavadora', brand: 'Samsung', model: 'WW90T534DAW', createdAt: daysAgo(25) },
  { id: 'a9', clientId: 'c7', type: 'Vitrocerámica', brand: 'Bosch', model: 'PKE611CA3E', createdAt: daysAgo(12) },
  { id: 'a10', clientId: 'c8', type: 'Frigorífico', brand: 'Liebherr', model: 'CNef 4815', serialNumber: '84.521.698.2', createdAt: daysAgo(3) },
  { id: 'a11', clientId: 'c3', type: 'Microondas', brand: 'Cecotec', model: 'ProClean 3110', createdAt: daysAgo(8) },
]

/** Hoy o en unos días, a una hora concreta. */
const visit = (d: number, h: number) => daysAgo(-d, h)

const year = new Date().getFullYear()
const ref = (n: number) => `R-${year}-${String(n).padStart(4, '0')}`

export const mockRepairs: Repair[] = [
  { id: 'r1', reference: ref(1), clientId: 'c1', applianceId: 'a1', createdAt: daysAgo(118), problem: 'No centrifuga y hace ruido al girar.', diagnosis: 'Rodamientos del tambor desgastados.', workDone: 'Cambio de rodamientos y retén.', parts: 'Kit rodamientos 6205 + 6206, retén', laborCost: 90, partsCost: 45, status: 'entregada', paidAt: daysAgo(112) },
  { id: 'r2', reference: ref(2), clientId: 'c2', applianceId: 'a3', createdAt: daysAgo(88), problem: 'No enfría la parte de abajo.', diagnosis: 'Sonda NTC del congelador defectuosa.', workDone: 'Sustitución de sonda.', parts: 'Sonda NTC Samsung DA32-00006W', laborCost: 60, partsCost: 22, status: 'entregada', paidAt: daysAgo(84) },
  { id: 'r3', reference: ref(3), clientId: 'c4', applianceId: 'a5', createdAt: daysAgo(55), problem: 'Los vasos salen con marcas blancas.', diagnosis: 'Descalcificador saturado.', workDone: 'Regeneración y cambio de resinas.', parts: 'Resinas 2 kg', laborCost: 75, partsCost: 38, status: 'entregada', paidAt: daysAgo(50), deliveredAt: daysAgo(50) },
  { id: 'r4', reference: ref(4), clientId: 'c5', applianceId: 'a7', createdAt: daysAgo(20), problem: 'No seca, la ropa sale húmeda.', diagnosis: 'Condensador obstruido y filtro roto.', workDone: 'Limpieza de condensador y cambio de filtro.', parts: 'Filtro de pelusa LG', laborCost: 55, partsCost: 18, status: 'finalizada' },
  { id: 'r5', reference: ref(5), clientId: 'c1', applianceId: 'a2', createdAt: daysAgo(9), problem: 'Error E24: no desagua.', diagnosis: 'Bomba de desagüe bloqueada por un hueso de aceituna.', workDone: 'Limpieza de bomba y prueba.', laborCost: 45, partsCost: 0, status: 'finalizada' },
  { id: 'r6', reference: ref(6), clientId: 'c3', applianceId: 'a4', createdAt: daysAgo(7), problem: 'El horno no calienta por arriba.', diagnosis: 'Resistencia superior cortada.', parts: 'Resistencia grill Teka 2000 W', laborCost: 50, partsCost: 41, status: 'esperando_piezas', internalNotes: 'Pieza pedida al distribuidor el lunes. Llega en 3-4 días.' },
  { id: 'r7', reference: ref(7), clientId: 'c6', applianceId: 'a8', createdAt: daysAgo(5), problem: 'Pierde agua por la puerta durante el lavado.', diagnosis: 'Goma de la puerta rajada.', laborCost: 50, partsCost: 0, status: 'en_reparacion' },
  { id: 'r8', reference: ref(8), clientId: 'c4', applianceId: 'a6', createdAt: daysAgo(4), problem: 'Poca presión en el grupo 2.', laborCost: 0, partsCost: 0, status: 'en_revision' },
  { id: 'r9', reference: ref(9), clientId: 'c7', applianceId: 'a9', createdAt: daysAgo(2), problem: 'Una zona no enciende y salta el diferencial a veces.', laborCost: 0, partsCost: 0, status: 'pendiente', visitAt: visit(0, 17), internalNotes: 'Cliente disponible por la tarde.' },
  { id: 'r10', reference: ref(10), clientId: 'c3', applianceId: 'a11', createdAt: daysAgo(1), problem: 'Hace chispas al calentar.', laborCost: 0, partsCost: 0, status: 'pendiente', visitAt: visit(1, 10) },
  { id: 'r11', reference: ref(11), clientId: 'c8', applianceId: 'a10', createdAt: daysAgo(0, 9), problem: 'Hace mucho ruido y se forma hielo detrás.', laborCost: 0, partsCost: 0, status: 'pendiente', visitAt: visit(0, 12) },
]

const qref = (n: number) => `P-${year}-${String(n).padStart(4, '0')}`
const day = (d: number) => daysAgo(d).slice(0, 10)

export const mockQuotes: Quote[] = [
  {
    id: 'q1', reference: qref(1), clientId: 'c3', repairId: 'r6', createdAt: daysAgo(7), issuedOn: day(7), vatRate: 21, status: 'aceptado',
    description: 'Sustitución de la resistencia superior (grill) del horno.',
    items: [
      { id: 'q1i1', kind: 'pieza', concept: 'Resistencia grill Teka 2000 W', quantity: 1, unitPrice: 41 },
      { id: 'q1i2', kind: 'mano_obra', concept: 'Mano de obra', quantity: 1, unitPrice: 50 },
    ],
  },
  {
    id: 'q2', reference: qref(2), clientId: 'c6', repairId: 'r7', createdAt: daysAgo(4), issuedOn: day(4), vatRate: 21, status: 'enviado',
    description: 'Cambio de la goma de la puerta (fuelle) de la lavadora.',
    items: [
      { id: 'q2i1', kind: 'pieza', concept: 'Fuelle puerta Samsung DC64-02888A', quantity: 1, unitPrice: 38.5 },
      { id: 'q2i2', kind: 'mano_obra', concept: 'Mano de obra', quantity: 1.5, unitPrice: 40 },
      { id: 'q2i3', kind: 'otro', concept: 'Desplazamiento', quantity: 1, unitPrice: 15 },
    ],
  },
  {
    id: 'q3', reference: qref(3), clientId: 'c4', repairId: 'r8', createdAt: daysAgo(1), issuedOn: day(1), vatRate: 21, status: 'borrador',
    description: 'Revisión del grupo 2 y cambio de juntas.',
    items: [{ id: 'q3i1', kind: 'mano_obra', concept: 'Revisión y ajuste', quantity: 1, unitPrice: 60 }],
  },
]

const exampleIds = new Set(mockClients.map((c) => c.id))
/** Los clientes de ejemplo no existen: no se les llama ni se les escribe. */
export function stopIfExample(clientId: string, e: { preventDefault(): void }) {
  if (!exampleIds.has(clientId)) return
  e.preventDefault()
  alert('Es un cliente de ejemplo. Con tus clientes se abriría la llamada o el WhatsApp.')
}
