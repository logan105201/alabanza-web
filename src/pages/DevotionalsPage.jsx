import React from 'react';
import { ExternalLink } from 'lucide-react';

const SHEET_URL = 'https://docs.google.com/spreadsheets/d/1hhJ7f6vqsdoWrCydCM6_OBzkiv6cG9D7Ywi4RjyhKOg/edit?gid=1147347189#gid=1147347189';

const DevotionalsPage = () => {
  return (
    <div className="p-6">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Devocionales</h2>
          <p className="mt-1 text-sm text-slate-500">Consulta el documento compartido de devocionales.</p>
        </div>
        <a
          href={SHEET_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <ExternalLink className="h-4 w-4" />
          Abrir en Google Sheets
        </a>
      </div>
      <div className="h-[72vh] overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
        <iframe
          src={SHEET_URL}
          title="Devocionales Google Sheets"
          className="h-full w-full border-0"
        />
      </div>
    </div>
  );
};

export default DevotionalsPage;
