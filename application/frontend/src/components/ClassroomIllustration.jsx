export default function ClassroomIllustration() {
  return (
    <div className="w-full flex flex-col items-center justify-center">
      <svg
        viewBox="0 0 460 340"
        className="w-full max-w-md h-auto"
        role="img"
        aria-label="Virtual classroom illustration"
      >
        {/* Soft Cream Backdrop Circle */}
        <circle cx="230" cy="175" r="145" fill="#EFE8DD" />

        {/* Pure White Window on Left */}
        <rect
          x="42"
          y="46"
          width="74"
          height="96"
          rx="6"
          fill="#FFFFFF"
          stroke="#1E1E24"
          strokeWidth="2.5"
        />
        <line x1="79" y1="46" x2="79" y2="142" stroke="#1E1E24" strokeWidth="2" />
        <line x1="42" y1="94" x2="116" y2="94" stroke="#1E1E24" strokeWidth="2" />

        {/* Charcoal Black Chalkboard */}
        <rect
          x="138"
          y="42"
          width="240"
          height="130"
          rx="8"
          fill="#1E1E24"
          stroke="#1E1E24"
          strokeWidth="3"
        />
        {/* Chalkboard Content */}
        <rect x="158" y="64" width="90" height="8" rx="4" fill="#FFFFFF" opacity="0.9" />
        <rect x="158" y="82" width="135" height="6" rx="3" fill="#E8E2D9" opacity="0.7" />
        <rect x="158" y="96" width="110" height="6" rx="3" fill="#E8E2D9" opacity="0.7" />
        {/* Expression Detection Preview Box on Chalkboard */}
        <rect
          x="292"
          y="64"
          width="68"
          height="68"
          rx="8"
          fill="none"
          stroke="#4E8D63"
          strokeWidth="2.5"
          strokeDasharray="6 4"
        />
        <circle cx="326" cy="94" r="16" fill="#E8E2D9" />
        <path
          d="M318 98 Q326 105 334 98"
          fill="none"
          stroke="#1E1E24"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <rect x="296" y="138" width="60" height="16" rx="4" fill="#F26444" />
        <text x="326" y="149" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="700">
          HAPPY 94%
        </text>

        {/* Lecturer (Pure White Collared Shirt + Charcoal Hair) */}
        <circle cx="176" cy="154" r="16" fill="#E8E2D9" stroke="#1E1E24" strokeWidth="2.5" />
        <path d="M160 150 C160 135, 192 135, 192 150 Z" fill="#1E1E24" />
        <path
          d="M150 218 C150 184, 202 184, 202 218 Z"
          fill="#FFFFFF"
          stroke="#1E1E24"
          strokeWidth="2.5"
        />
        <polygon points="176,174 169,186 176,184 183,186" fill="#F26444" />

        {/* Student 1 (Coral Orange Shirt) */}
        <circle cx="252" cy="166" r="14" fill="#E8E2D9" stroke="#1E1E24" strokeWidth="2.5" />
        <path d="M238 162 C238 148, 266 148, 266 162 Z" fill="#1E1E24" />
        <path
          d="M228 218 C228 190, 276 190, 276 218 Z"
          fill="#F26444"
          stroke="#1E1E24"
          strokeWidth="2.5"
        />

        {/* Student 2 (Light Warm Grey Shirt) */}
        <circle cx="316" cy="168" r="14" fill="#E8E2D9" stroke="#1E1E24" strokeWidth="2.5" />
        <path d="M302 164 C302 150, 330 150, 330 164 Z" fill="#1E1E24" />
        <path
          d="M294 218 C294 192, 338 192, 338 218 Z"
          fill="#E8E2D9"
          stroke="#1E1E24"
          strokeWidth="2.5"
        />

        {/* Student 3 (Coral Orange Shirt) */}
        <circle cx="372" cy="170" r="13" fill="#E8E2D9" stroke="#1E1E24" strokeWidth="2.5" />
        <path d="M359 166 C359 153, 385 153, 385 166 Z" fill="#1E1E24" />
        <path
          d="M351 218 C351 194, 393 194, 393 218 Z"
          fill="#F26444"
          stroke="#1E1E24"
          strokeWidth="2.5"
        />

        {/* Light Warm Grey Desk Surface with Coral Orange Trim */}
        <rect
          x="56"
          y="218"
          width="348"
          height="14"
          rx="4"
          fill="#E8E2D9"
          stroke="#1E1E24"
          strokeWidth="2.5"
        />
        <rect
          x="56"
          y="232"
          width="348"
          height="8"
          rx="2"
          fill="#F26444"
          stroke="#1E1E24"
          strokeWidth="2"
        />

        {/* Charcoal Black Table Legs */}
        <rect x="82" y="240" width="12" height="66" rx="3" fill="#1E1E24" />
        <rect x="366" y="240" width="12" height="66" rx="3" fill="#1E1E24" />

        {/* Pure White Notebooks on Desk */}
        <rect
          x="114"
          y="206"
          width="46"
          height="12"
          rx="2"
          fill="#FFFFFF"
          stroke="#1E1E24"
          strokeWidth="2"
        />
        <rect
          x="120"
          y="198"
          width="42"
          height="8"
          rx="2"
          fill="#FFFFFF"
          stroke="#1E1E24"
          strokeWidth="2"
        />

        {/* Small Desk Plant on the Right (Coral Orange Pot + Leaf Green Leaves) */}
        <path
          d="M366 196 L388 196 L384 218 L370 218 Z"
          fill="#F26444"
          stroke="#1E1E24"
          strokeWidth="2"
        />
        <path
          d="M377 196 C377 180, 362 176, 364 188 C366 194, 374 196, 377 196 Z"
          fill="#4E8D63"
          stroke="#1E1E24"
          strokeWidth="1.8"
        />
        <path
          d="M377 196 C377 178, 393 175, 390 188 C388 194, 380 196, 377 196 Z"
          fill="#4E8D63"
          stroke="#1E1E24"
          strokeWidth="1.8"
        />
        <path
          d="M377 194 C373 175, 381 175, 377 194 Z"
          fill="#4E8D63"
          stroke="#1E1E24"
          strokeWidth="1.8"
        />
      </svg>
    </div>
  );
}