'use client';

/**
 * Isi dialog "Ajukan bergabung" Anggota 1.0: pesan + isian RT/RW (opsional, maks 20). Dipakai bersama gabung-komunitas, profil komunitas,
 * dan /app/komunitas/[id] supaya ketiganya mengirim `rtRw` ke POST /komunitas/:id/join-requests dengan pola yang sama.
 */
export const RT_RW_MAKS = 20;

export function IsiDialogGabung1({ pesan, rtRw, onUbah }: { pesan: string; rtRw: string; onUbah: (nilai: string) => void }) {
  return (
    <div className="flex flex-col gap-3 text-left">
      <p className="text-center">{pesan}</p>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-bold text-tinta-900">RT/RW (opsional)</span>
        <input
          value={rtRw}
          onChange={(e) => onUbah(e.target.value.slice(0, RT_RW_MAKS))}
          maxLength={RT_RW_MAKS}
          placeholder="mis. RT 08/RW 10"
          className="h-12 rounded-r1-16 border border-pasir-200 bg-kartu px-3 text-base text-tinta-900 placeholder:text-tinta-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
        />
      </label>
    </div>
  );
}
