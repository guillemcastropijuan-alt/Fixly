import type { NewAppliance, NewClient } from '../data/store'

export type ApplianceDraft = Omit<NewAppliance, 'clientId'>

export const emptyClient: NewClient = { name: '', phone: '', email: '', address: '', postalCode: '', city: '', notes: '' }
export const emptyAppliance: ApplianceDraft = { type: '', brand: '', model: '', serialNumber: '', purchaseDate: '', notes: '' }

/** Tipos frecuentes que se eligen con un toque. */
export const COMMON_TYPES = ['Lavadora', 'Frigorífico', 'Lavavajillas', 'Horno', 'Secadora', 'Vitrocerámica', 'Microondas', 'Termo']
