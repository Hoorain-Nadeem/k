// Print-ready asset label: organisation, asset, code, location, QR and scan instruction.
export default function Label({ data }) {
  return (
    <div className="flex w-[86mm] break-inside-avoid items-center gap-3 rounded-lg border-2 border-black bg-white p-3 text-black">
      <img src={data.qr} alt={`QR code for ${data.asset.name}`} className="h-[34mm] w-[34mm]" />
      <div className="min-w-0 text-[11px] leading-snug">
        <p className="font-bold uppercase tracking-wide">{data.orgName}</p>
        <p className="mt-1 text-[15px] font-extrabold leading-tight">{data.asset.name}</p>
        <p className="font-mono text-[13px] font-bold">{data.asset.assetCode}</p>
        <p>{data.asset.location}</p>
        <p className="mt-1.5 border-t border-black pt-1 text-[10px]">Scan with your phone camera to view this asset or report a problem.</p>
      </div>
    </div>
  );
}
