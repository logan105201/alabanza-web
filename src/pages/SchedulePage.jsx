import React, { useState } from 'react';
import ScheduleGrid from '../components/ScheduleGrid';

const SchedulePage = ({ location }) => {
  const [selectedMonth, setSelectedMonth] = useState('01-2026');
  
  // Nombres de los meses
  const monthNames = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
  ];

  // Generar opciones para el año 2026
  const year = 2026;
  const monthOptions = monthNames.map((name, index) => {
    // Formato '01-2026', '02-2026', etc.
    const monthNumber = (index + 1).toString().padStart(2, '0');
    return {
      value: `${monthNumber}-${year}`,
      label: `${name} ${year}`
    };
  });

  return (
    <div className="p-6">
      <div className="flex justify-between items-end mb-6">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">
            Programación {location}
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Gestiona los músicos, temas y eventos del mes.
          </p>
        </div>
        <div className="flex space-x-2">
          <select 
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 block p-2.5 outline-none"
          >
            {monthOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      
      <div className="mt-4">
        <ScheduleGrid 
          location={location} 
          monthName={monthOptions.find(opt => opt.value === selectedMonth)?.label || 'Mes'} 
          monthId={selectedMonth}
        />
      </div>
    </div>
  );
};

export default SchedulePage;
