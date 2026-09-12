import { initializeApp } from 'firebase/app'
import { getAnalytics, isSupported } from 'firebase/analytics'
import { getAuth } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'
import { getStorage } from 'firebase/storage'

const firebaseConfig = {
  apiKey: 'AIzaSyDhGV8gHNJbe99tD1Ax_huDzLjkWf9PmFw',
  authDomain: 'getstaie.firebaseapp.com',
  projectId: 'getstaie',
  storageBucket: 'getstaie.firebasestorage.app',
  messagingSenderId: '722373135814',
  appId: '1:722373135814:web:4db7ced2fef34ae078b6c7',
  measurementId: 'G-JEXC8DVBY1'
}

export const firebaseApp = initializeApp(firebaseConfig)

export const auth = getAuth(firebaseApp)
export const db = getFirestore(firebaseApp)
export const storage = getStorage(firebaseApp)

// Analytics only works in real browser environments (not Capacitor/Electron),
// so initialize it lazily where supported.
export const analyticsPromise = isSupported().then((supported) =>
  supported ? getAnalytics(firebaseApp) : null
)
