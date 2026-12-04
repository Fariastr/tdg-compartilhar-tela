export type PublicRoom = {
  code: string
  name: string
  owner: string
  initials: string
  color: string
  people: number
  live: boolean
}

export const publicRooms: PublicRoom[] = [
  {
    code: 'TDG-7K2M',
    name: 'Cinema da Sexta',
    owner: 'Bob Esponja',
    initials: 'BE',
    color: '#f2c94c',
    people: 6,
    live: true,
  },
  {
    code: 'TDG-3P9X',
    name: 'Sala do Shrek',
    owner: 'Shrek',
    initials: 'SH',
    color: '#7cc576',
    people: 4,
    live: true,
  },
  {
    code: 'TDG-5R1V',
    name: 'Game Night',
    owner: 'Goku',
    initials: 'GO',
    color: '#f77646',
    people: 3,
    live: false,
  },
  {
    code: 'TDG-8W4Q',
    name: 'Papo de Domingo',
    owner: 'Scooby',
    initials: 'SC',
    color: '#8b7cff',
    people: 2,
    live: false,
  },
]

export const cartoonNames = [
  'Bob Esponja',
  'Patrick',
  'Sandy',
  'Shrek',
  'Asno',
  'Goku',
  'Mickey',
  'Pato Donald',
  'Scooby',
  'Shaggy',
  'Velma',
  'Garfield',
  'Tom',
  'Jerry',
  'Bugs Bunny',
  'Nemo',
  'Dory',
  'Simba',
  'Panda',
  'Mario',
]

export type Participant = {
  name: string
  initials: string
  color: string
  status: 'Transmitindo' | 'Assistindo' | 'Você'
}

export const baseParticipants: Participant[] = [
  { name: 'Bob Esponja', initials: 'BE', color: '#f2c94c', status: 'Transmitindo' },
  { name: 'Patrick', initials: 'PA', color: '#ff9f7a', status: 'Assistindo' },
  { name: 'Sandy', initials: 'SA', color: '#7cc576', status: 'Assistindo' },
]

export const qualityOptions = [
  { label: 'Jogo', detail: '60 fps para jogos' },
  { label: 'Nítida', detail: 'Alta qualidade' },
  { label: 'Equilibrada', detail: 'Bonita e leve' },
  { label: 'Mais leve', detail: 'Menos gasto' },
]

export function randomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let i = 0; i < 4; i += 1) code += chars[Math.floor(Math.random() * chars.length)]
  return `TDG-${code}`
}

export function randomCartoonName() {
  return cartoonNames[Math.floor(Math.random() * cartoonNames.length)]
}
