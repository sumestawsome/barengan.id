/**
 * Ilustrasi vektor lokal bergaya Clean Flat & Friendly Rounded
 * yang memvisualisasikan konsep patungan langganan digital (slot grup,
 * peserta, dan pembayaran terkonfirmasi) tanpa kredensial atau data pengguna nyata.
 */
export default function HeroPatunganIllustration() {
  return (
    <div className="w-full max-w-md mx-auto lg:max-w-none">
      <svg
        viewBox="0 0 460 360"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Ilustrasi patungan langganan digital Barengan.id dengan kartu paket, kuota slot peserta, dan pembayaran terkonfirmasi"
        className="w-full h-auto"
      >
        {/* Background Soft Card Frame */}
        <rect x="16" y="16" width="428" height="328" rx="24" fill="#EBF3FE" stroke="#BFDBFE" strokeWidth="1.5" />

        {/* Decorative Soft Shapes */}
        <circle cx="386" cy="70" r="36" fill="#DBEAFE" />
        <circle cx="70" cy="292" r="28" fill="#DBEAFE" />

        {/* Smartphone Container */}
        <rect x="64" y="38" width="212" height="284" rx="24" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
        {/* Smartphone Speaker */}
        <rect x="142" y="52" width="56" height="6" rx="3" fill="#E2E8F0" />

        {/* Subscription Header Card inside Phone */}
        <rect x="82" y="72" width="176" height="72" rx="14" fill="#023E8A" />
        <rect x="96" y="86" width="34" height="34" rx="10" fill="#FFFFFF" fillOpacity="0.16" />
        <path d="M107 103L112 98L119 108H105L107 103Z" fill="#FFFFFF" />
        <rect x="140" y="88" width="84" height="10" rx="5" fill="#FFFFFF" />
        <rect x="140" y="105" width="58" height="8" rx="4" fill="#93C5FD" />
        <rect x="96" y="128" width="148" height="6" rx="3" fill="#1D4ED8" />
        <rect x="96" y="128" width="111" height="6" rx="3" fill="#34D399" />

        {/* Group Slots Rows inside Phone */}
        <rect x="82" y="158" width="176" height="38" rx="10" fill="#F8FAFC" stroke="#E2E8F0" strokeWidth="1" />
        <circle cx="102" cy="177" r="10" fill="#EBF3FE" />
        <circle cx="102" cy="177" r="4" fill="#023E8A" />
        <rect x="120" y="170" width="66" height="7" rx="3.5" fill="#1E293B" />
        <rect x="120" y="181" width="44" height="5" rx="2.5" fill="#94A3B8" />
        <rect x="202" y="169" width="46" height="16" rx="8" fill="#ECFDF5" />
        <text x="225" y="180" textAnchor="middle" fill="#047857" fontSize="8.5" fontWeight="700" fontFamily="Sora, sans-serif">
          LUNAS
        </text>

        <rect x="82" y="204" width="176" height="38" rx="10" fill="#F8FAFC" stroke="#E2E8F0" strokeWidth="1" />
        <circle cx="102" cy="223" r="10" fill="#EBF3FE" />
        <circle cx="102" cy="223" r="4" fill="#023E8A" />
        <rect x="120" y="216" width="60" height="7" rx="3.5" fill="#1E293B" />
        <rect x="120" y="227" width="40" height="5" rx="2.5" fill="#94A3B8" />
        <rect x="202" y="215" width="46" height="16" rx="8" fill="#ECFDF5" />
        <text x="225" y="226" textAnchor="middle" fill="#047857" fontSize="8.5" fontWeight="700" fontFamily="Sora, sans-serif">
          LUNAS
        </text>

        <rect x="82" y="250" width="176" height="38" rx="10" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" strokeDasharray="4 3" />
        <circle cx="102" cy="269" r="10" fill="#FEF3C7" />
        <circle cx="102" cy="269" r="4" fill="#D97706" />
        <rect x="120" y="262" width="54" height="7" rx="3.5" fill="#475569" />
        <rect x="120" y="273" width="38" height="5" rx="2.5" fill="#94A3B8" />
        <rect x="196" y="261" width="52" height="16" rx="8" fill="#EBF3FE" />
        <text x="222" y="272" textAnchor="middle" fill="#023E8A" fontSize="8" fontWeight="700" fontFamily="Sora, sans-serif">
          1 SLOT SISA
        </text>

        {/* Bottom Home Bar */}
        <rect x="140" y="304" width="60" height="5" rx="2.5" fill="#E2E8F0" />

        {/* Floating Card Top Right: Pembayaran Terkonfirmasi */}
        <rect x="252" y="74" width="172" height="86" rx="16" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
        <circle cx="280" cy="103" r="14" fill="#ECFDF5" />
        <path d="M274 103.5L278.2 107.5L286.5 99" stroke="#059669" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <text x="302" y="100" fill="#0F172A" fontSize="11" fontWeight="700" fontFamily="Sora, sans-serif">
          Slot Terkunci
        </text>
        <text x="302" y="115" fill="#64748B" fontSize="9.5" fontWeight="500" fontFamily="Sora, sans-serif">
          Verifikasi Tercatat
        </text>
        <rect x="268" y="130" width="140" height="16" rx="8" fill="#EBF3FE" />
        <text x="338" y="141" textAnchor="middle" fill="#023E8A" fontSize="8.5" fontWeight="700" fontFamily="Sora, sans-serif">
          3 / 4 Peserta Siap
        </text>

        {/* Floating Card Bottom Right: Patungan Terbagi Rata */}
        <rect x="252" y="196" width="172" height="92" rx="16" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
        <text x="268" y="220" fill="#0F172A" fontSize="10.5" fontWeight="700" fontFamily="Sora, sans-serif">
          Berbagi Biaya Resmi
        </text>
        <text x="268" y="235" fill="#64748B" fontSize="9" fontWeight="500" fontFamily="Sora, sans-serif">
          Kuota grup dipantau rapi
        </text>
        {/* Participant Avatar Dots */}
        <circle cx="280" cy="260" r="12" fill="#023E8A" stroke="#FFFFFF" strokeWidth="2" />
        <text x="280" y="263.5" textAnchor="middle" fill="#FFFFFF" fontSize="8.5" fontWeight="700" fontFamily="Sora, sans-serif">
          P1
        </text>
        <circle cx="298" cy="260" r="12" fill="#2563EB" stroke="#FFFFFF" strokeWidth="2" />
        <text x="298" y="263.5" textAnchor="middle" fill="#FFFFFF" fontSize="8.5" fontWeight="700" fontFamily="Sora, sans-serif">
          P2
        </text>
        <circle cx="316" cy="260" r="12" fill="#059669" stroke="#FFFFFF" strokeWidth="2" />
        <text x="316" y="263.5" textAnchor="middle" fill="#FFFFFF" fontSize="8.5" fontWeight="700" fontFamily="Sora, sans-serif">
          P3
        </text>
        <circle cx="334" cy="260" r="12" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="1.5" strokeDasharray="3 2" />
        <text x="334" y="263.5" textAnchor="middle" fill="#64748B" fontSize="9" fontWeight="700" fontFamily="Sora, sans-serif">
          +
        </text>
        <rect x="354" y="249" width="54" height="22" rx="8" fill="#ECFDF5" />
        <text x="381" y="263" textAnchor="middle" fill="#047857" fontSize="9" fontWeight="700" fontFamily="Sora, sans-serif">
          AKTIF
        </text>
      </svg>
    </div>
  );
}
