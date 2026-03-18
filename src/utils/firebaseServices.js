import { collection, doc, getDoc, getDocs, setDoc, query, where } from 'firebase/firestore';
import { db } from '../firebase';

export const saveSchedule = async (location, month, dateStr, fieldPath, value) => {
  try {
    const docId = `${location}-${month}`;
    const docRef = doc(db, 'schedules', docId);
    
    // El documento en la BD tiene esta estructura: { [dateStr]: { [fieldPath]: value } }
    await setDoc(docRef, {
      [dateStr]: {
        [fieldPath]: value
      }
    }, { merge: true });
    
    return true;
  } catch (error) {
    console.error("Error saving schedule: ", error);
    return false;
  }
};

export const getMonthSchedule = async (location, month) => {
  try {
    const docId = `${location}-${month}`;
    const docRef = doc(db, 'schedules', docId);
    const docSnap = await getDoc(docRef);

    if (docSnap.exists()) {
      return docSnap.data();
    } else {
      return null;
    }
  } catch (error) {
    console.error("Error fetching schedule: ", error);
    return null;
  }
};

// Utils para fechas
export const getSundaysInMonth = (monthString) => {
  // Espera formato "MM-YYYY" ej: "01-2026"
  const [m, y] = monthString.split('-');
  const month = parseInt(m, 10) - 1; // 0 indexado
  const year = parseInt(y, 10);
  
  const sundays = [];
  const date = new Date(year, month, 1);
  
  // Encontrar el primer domingo
  while (date.getDay() !== 0) {
    date.setDate(date.getDate() + 1);
  }
  
  // Obtener todos los domingos del mes
  while (date.getMonth() === month) {
    const day = date.getDate();
    // Obtener las 3 primeras letras del mes en español
    const monthNameLength3 = date.toLocaleString('es-ES', { month: 'short' }).replace('.', '');
    sundays.push({ dateStr: `${day}-${monthNameLength3}.` });
    date.setDate(date.getDate() + 7);
  }
  
  return sundays;
};
