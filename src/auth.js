// Autenticación simulada con Google para la demo de SumTime.
//
// Para conectar Firebase de verdad, este es el ÚNICO archivo que cambia:
//   npm install firebase
//   import { initializeApp } from 'firebase/app';
//   import { getAuth, GoogleAuthProvider, signInWithPopup, signOut as fbSignOut } from 'firebase/auth';
//   const app = initializeApp({ /* claves de console.firebase.google.com */ });
//   export async function signInWithGoogle() {
//     const cred = await signInWithPopup(getAuth(app), new GoogleAuthProvider());
//     return { name: cred.user.displayName, email: cred.user.email, initial: cred.user.displayName[0] };
//   }

const KEY = 'sumtime:session';

export const demoUser = {
  name: 'Cliente Uno',
  email: 'cliente1@sumtime.pe',
  initial: 'C',
};

export function getSession() {
  try {
    return JSON.parse(localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export function saveSession(user) {
  localStorage.setItem(KEY, JSON.stringify({ ...user, since: Date.now() }));
}

export function signOut() {
  localStorage.removeItem(KEY);
}

/* ---------- Perfil: rubro + situación tributaria ----------
 * Personaliza el copy y los ejemplos. No cambia el motor de cálculo del MVP
 * (eso vive en el app Next.js), pero adapta la experiencia al rubro del usuario.
 */

const PROFILE_KEY = 'sumtime:profile';

// Profesiones para personalizar copy y ejemplos (no el cálculo).
export const RUBROS = [
  'Abogado/a',
  'Psicólogo/a',
  'Diseñador/a',
  'Médico/a',
  'Ingeniero/a',
  'Consultor/a',
  'Otro',
];

// Situación ante la SUNAT: el cálculo SÍ se ramifica por aquí (grupos del doc).
export const SITUACIONES = {
  A: { label: 'Independiente 4ta', desc: 'Solo emito Recibos por Honorarios.' },
  B: { label: 'Con suspensión vigente', desc: 'Ya tramité el Formulario 1609.' },
  C: { label: 'Mixto 4ta + 5ta', desc: 'Además estoy en planilla.' },
};

const DEFAULT_PROFILE = { rubro: 'Abogado/a', situacion: 'A' };

export function getProfile() {
  try {
    return { ...DEFAULT_PROFILE, ...JSON.parse(localStorage.getItem(PROFILE_KEY)) };
  } catch {
    return { ...DEFAULT_PROFILE };
  }
}

export function saveProfile(patch) {
  const next = { ...getProfile(), ...patch };
  localStorage.setItem(PROFILE_KEY, JSON.stringify(next));
  return next;
}
