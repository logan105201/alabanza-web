import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';

const scheduleCache = new Map();
const scheduleRequests = new Map();
const CACHE_PREFIX = 'schedule-cache-v1';
const generationsDocRef = doc(db, 'settings', 'generations');

const buildScheduleDocId = (location, month) => `${location}-${month}`;
const buildAttendanceDocRef = (location, month) => doc(db, 'attendance', buildScheduleDocId(location, month));
const buildCacheKey = (docId) => `${CACHE_PREFIX}:${docId}`;

const readStoredSchedule = (docId) => {
  try {
    const stored = localStorage.getItem(buildCacheKey(docId));
    if (!stored) return null;
    return JSON.parse(stored);
  } catch (error) {
    console.warn('Error leyendo cache local:', error);
    return null;
  }
};

const writeStoredSchedule = (docId, data) => {
  try {
    localStorage.setItem(buildCacheKey(docId), JSON.stringify(data));
  } catch (error) {
    console.warn('Error guardando cache local:', error);
  }
};

const setNestedValue = (target, path, value) => {
  const keys = path.split('.');
  let current = target;

  keys.forEach((key, index) => {
    if (index === keys.length - 1) {
      current[key] = value;
      return;
    }

    current[key] = current[key] || {};
    current = current[key];
  });

  return target;
};

const normalizeLegacyDotFields = (source = {}) => {
  const normalized = {};

  Object.entries(source).forEach(([dateStr, dateValue]) => {
    if (!dateValue || typeof dateValue !== 'object' || Array.isArray(dateValue)) {
      normalized[dateStr] = dateValue;
      return;
    }

    normalized[dateStr] = {};
    Object.entries(dateValue).forEach(([key, value]) => {
      if (key.includes('.')) {
        setNestedValue(normalized[dateStr], key, value);
      } else {
        normalized[dateStr][key] = value;
      }
    });
  });

  return normalized;
};

export const saveSchedule = async (location, month, dateStr, fieldPath, value) => {
  try {
    const docId = buildScheduleDocId(location, month);
    const docRef = doc(db, 'schedules', docId);
    const payload = { [dateStr]: setNestedValue({}, fieldPath, value) };

    await setDoc(docRef, payload, { merge: true });

    const cached = scheduleCache.get(docId) || {};
    const nextCache = structuredClone(cached);
    nextCache[dateStr] = nextCache[dateStr] || {};
    setNestedValue(nextCache[dateStr], fieldPath, value);
    scheduleCache.set(docId, nextCache);
    writeStoredSchedule(docId, nextCache);

    return true;
  } catch (error) {
    console.error('Error saving schedule: ', error);
    alert(`Error de Firebase al guardar: ${error.message}\n\nCodigo: ${error.code}`);
    return false;
  }
};

export const saveAttendance = async (location, month, dateStr, roleId, value) => {
  try {
    const docId = buildScheduleDocId(location, month);
    const docRef = buildAttendanceDocRef(location, month);
    const payload = { [dateStr]: { [roleId]: value } };

    await setDoc(docRef, payload, { merge: true });

    const cached = scheduleCache.get(docId) || {};
    const nextCache = structuredClone(cached);
    nextCache[dateStr] = nextCache[dateStr] || {};
    nextCache[dateStr].attendance = nextCache[dateStr].attendance || {};
    nextCache[dateStr].attendance[roleId] = value;
    scheduleCache.set(docId, nextCache);
    writeStoredSchedule(docId, nextCache);

    return true;
  } catch (error) {
    console.error('Error saving attendance: ', error);
    alert(`Error de Firebase al guardar asistencia: ${error.message}`);
    return false;
  }
};

const fetchMonthSchedule = async (location, month) => {
  const docId = buildScheduleDocId(location, month);
  const docRef = doc(db, 'schedules', docId);
  const attendanceRef = buildAttendanceDocRef(location, month);
  const [docSnap, attendanceSnap] = await Promise.all([
    getDoc(docRef),
    getDoc(attendanceRef)
  ]);

  const normalized = docSnap.exists() ? normalizeLegacyDotFields(docSnap.data()) : {};
  const attendance = attendanceSnap.exists() ? attendanceSnap.data() : {};

  Object.entries(attendance).forEach(([dateStr, attendanceByRole]) => {
    normalized[dateStr] = normalized[dateStr] || {};
    normalized[dateStr].attendance = {
      ...(normalized[dateStr].attendance || {}),
      ...attendanceByRole
    };
  });

  scheduleCache.set(docId, normalized);
  writeStoredSchedule(docId, normalized);
  return normalized;
};

export const getCachedMonthSchedule = (location, month) => {
  const docId = buildScheduleDocId(location, month);
  const cached = scheduleCache.get(docId);
  if (cached) return cached;

  const stored = readStoredSchedule(docId);
  if (stored) {
    scheduleCache.set(docId, stored);
    return stored;
  }

  return null;
};

export const getMonthSchedule = async (location, month, options = {}) => {
  const docId = buildScheduleDocId(location, month);
  const cached = getCachedMonthSchedule(location, month);
  if (cached && !options.forceRefresh) return cached;

  if (!scheduleRequests.has(docId)) {
    scheduleRequests.set(
      docId,
      fetchMonthSchedule(location, month)
        .catch((error) => {
          console.error('Error fetching schedule: ', error);
          return getCachedMonthSchedule(location, month) || {};
        })
        .finally(() => {
          scheduleRequests.delete(docId);
        })
    );
  }

  return scheduleRequests.get(docId);
};

export const preloadMonthSchedule = (location, month) => {
  const docId = buildScheduleDocId(location, month);
  if (!scheduleCache.has(docId) && !scheduleRequests.has(docId)) {
    scheduleRequests.set(
      docId,
      fetchMonthSchedule(location, month)
        .catch((error) => {
          console.warn('No se pudo precargar el mes:', error);
          return null;
        })
        .finally(() => {
          scheduleRequests.delete(docId);
        })
    );
  }
};

export const getGenerations = async () => {
  try {
    const docSnap = await getDoc(generationsDocRef);
    if (!docSnap.exists()) return [];
    return Array.isArray(docSnap.data().people) ? docSnap.data().people : [];
  } catch (error) {
    console.error('Error fetching generations: ', error);
    return [];
  }
};

export const saveGenerations = async (people) => {
  try {
    const cleanedPeople = people
      .map((person) => ({
        id: person.id,
        name: person.name.trim(),
        phone: person.phone.trim()
      }))
      .filter((person) => person.name || person.phone);

    await setDoc(generationsDocRef, { people: cleanedPeople }, { merge: true });
    return true;
  } catch (error) {
    console.error('Error saving generations: ', error);
    alert(`Error de Firebase al guardar generaciones: ${error.message}`);
    return false;
  }
};

export const getSundaysInMonth = (monthString) => {
  const [m, y] = monthString.split('-');
  const month = parseInt(m, 10) - 1;
  const year = parseInt(y, 10);

  const sundays = [];
  const date = new Date(year, month, 1);

  while (date.getDay() !== 0) {
    date.setDate(date.getDate() + 1);
  }

  while (date.getMonth() === month) {
    const day = date.getDate();
    const shortMonth = date.toLocaleString('es-ES', { month: 'short' }).replace('.', '');
    sundays.push({ dateStr: `${day}-${shortMonth}.` });
    date.setDate(date.getDate() + 7);
  }

  return sundays;
};
