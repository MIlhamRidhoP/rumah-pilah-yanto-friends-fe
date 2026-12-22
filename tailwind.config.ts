import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#157F52',
          600: '#126C46',
          50: '#E3F0EA'
        },
        gold: {
          DEFAULT: '#F1A73A',
          soft: '#FDF4E7',
          deep: '#8A5B00'
        },
        plastic: {
          DEFAULT: '#2669BF',
          soft: '#E6F0FB'
        },
        organic: {
          DEFAULT: '#437A1A',
          soft: '#EDF6E3'
        },
        metal: {
          DEFAULT: '#606378',
          soft: '#EEEEF2'
        },
        logam: {
          DEFAULT: '#7F602C',
          soft: '#F3EBDD'
        },
        danger: {
          DEFAULT: '#C03232',
          soft: '#FBE8E8'
        },
        surface: '#F4F7F3',
        card: '#FFFFFF',
        ink: {
          DEFAULT: '#0F1F14',
          2: '#2D3A33'
        },
        muted: '#5C6C63',
        border: '#E8EFE9',
        // Warna 1.0: kunci baru, tidak menimpa token lama. Nilai lewat kanal RGB di globals.css.
        hutan: { 900: 'rgb(var(--r1-hutan-900) / <alpha-value>)', 700: 'rgb(var(--r1-hutan-700) / <alpha-value>)', 100: 'rgb(var(--r1-hutan-100) / <alpha-value>)' },
        daun: { 600: 'rgb(var(--r1-daun-600) / <alpha-value>)', 100: 'rgb(var(--r1-daun-100) / <alpha-value>)' },
        limau: { 400: 'rgb(var(--r1-limau-400) / <alpha-value>)', 100: 'rgb(var(--r1-limau-100) / <alpha-value>)', 900: 'rgb(var(--r1-limau-900) / <alpha-value>)' },
        // amber 1.0 dinamai 'kuning' agar tidak bentrok dengan amber bawaan Tailwind.
        kuning: { 500: 'rgb(var(--r1-amber-500) / <alpha-value>)', 100: 'rgb(var(--r1-amber-100) / <alpha-value>)', 900: 'rgb(var(--r1-amber-900) / <alpha-value>)', 300: 'rgb(var(--r1-amber-300) / <alpha-value>)', 700: 'rgb(var(--r1-amber-700) / <alpha-value>)' },
        krem: { 50: 'rgb(var(--r1-krem-50) / <alpha-value>)', 200: 'rgb(var(--r1-krem-200) / <alpha-value>)' },
        pasir: { 200: 'rgb(var(--r1-pasir-200) / <alpha-value>)' },
        langit: { 100: 'rgb(var(--r1-langit-100) / <alpha-value>)', 700: 'rgb(var(--r1-langit-700) / <alpha-value>)' },
        // Garis kolom Auth 1.0 = border/strong global (#7C8E83, bukan bagian 33 variabel Warna 1.0).
        'garis-kolom': '#7C8E83',
        // Tombol nonaktif 1.0 = disabled/bg global (#E3E9E5, bukan bagian 33 variabel Warna 1.0); teksnya tinta/500.
        'nonaktif-bg': '#E3E9E5',
        kartu: 'rgb(var(--r1-kartu) / <alpha-value>)',
        tinta: { 900: 'rgb(var(--r1-tinta-900) / <alpha-value>)', 700: 'rgb(var(--r1-tinta-700) / <alpha-value>)', 500: 'rgb(var(--r1-tinta-500) / <alpha-value>)' },
        bahaya: { 600: 'rgb(var(--r1-bahaya-600) / <alpha-value>)', 100: 'rgb(var(--r1-bahaya-100) / <alpha-value>)', 50: 'rgb(var(--r1-bahaya-50) / <alpha-value>)', 300: 'rgb(var(--r1-bahaya-300) / <alpha-value>)' },
        tanah: { 700: 'rgb(var(--r1-tanah-700) / <alpha-value>)', 500: 'rgb(var(--r1-tanah-500) / <alpha-value>)' },
        // lapisan = tinta/900 alfa 0,45
        lapisan: 'rgb(var(--r1-lapisan) / var(--r1-lapisan-alfa))',
        grafik: { 'kertas-daun': 'rgb(var(--r1-grafik-kertas-daun) / <alpha-value>)', 'batang-terang': 'rgb(var(--r1-grafik-batang-berjalan-terang) / <alpha-value>)', 'batang-gelap': 'rgb(var(--r1-grafik-batang-berjalan-gelap) / <alpha-value>)', 'garis-sumbu': 'rgb(var(--r1-grafik-garis-sumbu) / <alpha-value>)' }
      },
      fontFamily: {
        display: ['var(--font-plus-jakarta)', 'sans-serif'],
        sans: ['var(--font-inter)', 'sans-serif'],
        // Inter 1.0 (next/font), hanya aktif lewat kelas font-r1 di pembungkus tema.
        r1: ['var(--font-r1-inter)', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'Helvetica', 'Arial', 'sans-serif']
      },
      borderRadius: {
        sm: '10px',
        DEFAULT: '14px',
        lg: '20px',
        // Radius 1.0 (kunci baru)
        'r1-12': '12px',
        'r1-14': '14px',
        'r1-16': '16px',
        'r1-18': '18px',
        'r1-20': '20px',
        'r1-22': '22px',
        'r1-24': '24px',
        'r1-28': '28px',
        'r1-32': '32px',
        'r1-36': '36px'
      },
      boxShadow: {
        sm: '0 1px 2px rgba(15, 31, 20, 0.04)',
        DEFAULT: '0 4px 12px rgba(15, 31, 20, 0.06)',
        md: '0 8px 24px rgba(15, 31, 20, 0.08)',
        lg: '0 16px 40px rgba(15, 31, 20, 0.12)',
        // Bayangan 1.0 (kunci baru). r1-dialog dan r1-toast dari node 248991 dan 249077.
        'r1-kartu': '0 2px 8px rgba(10, 64, 41, 0.08)',
        'r1-unggulan': '0 8px 20px rgba(10, 64, 41, 0.08)',
        'r1-dialog': '0 16px 40px rgba(0, 0, 0, 0.18)',
        'r1-toast': '0 12px 28px rgba(0, 0, 0, 0.18)',
        // Bayangan 1.0 lanjutan: bilah/sheet dan lainnya. Warna --r1-bayangan (= hutan-900; tetap gelap di mode gelap).
        'r1-bilah': '0 -6px 22px rgb(var(--r1-bayangan) / 0.15)',
        'r1-bilah-tipis': '0 -4px 12px rgb(var(--r1-bayangan) / 0.08)',
        'r1-sheet': '0 16px 32px rgb(var(--r1-bayangan) / 0.25)',
        'r1-melayang': '0 10px 24px rgb(var(--r1-bayangan) / 0.2)',
        'r1-sukses': '0 10px 30px rgb(var(--r1-bayangan) / 0.3)',
        'r1-tooltip': '0 6px 18px rgb(var(--r1-bayangan) / 0.18)',
        'r1-tarik': '0 4px 14px rgb(var(--r1-bayangan) / 0.2)',
        'r1-fab': '0 0 0 5px rgb(var(--r1-krem-50)), 0 8px 16px rgb(var(--r1-bayangan) / 0.33)',
        'r1-menu': '0 8px 24px rgb(var(--r1-tinta-900) / 0.14), 0 2px 6px rgb(var(--r1-tinta-900) / 0.08)',
        // Di luar skala --r1-*: warna lama dipertahankan (hasil visual sama).
        'r1-halaman': '0 20px 60px rgba(15, 31, 20, 0.14)',
        'r1-logo': '0 4px 12px rgba(26, 92, 46, 0.4)'
      },
      backgroundImage: {
        'brand-gradient': 'linear-gradient(135deg, #105F3E 0%, #157F52 60%, #67AC8F 100%)',
        'brand-gradient-soft': 'linear-gradient(135deg, #E3F0EA 0%, #F4FAF7 100%)',
        'sidebar-gradient': 'linear-gradient(180deg, #105F3E 0%, #157F52 100%)'
      },
      keyframes: {
        // Splash 1.0: memudar 200 ms setelah layar peluncuran PWA (node 70689).
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' }
        },
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(14px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' }
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' }
        },
        'pulse-glow': {
          '0%, 100%': { opacity: '0.55', transform: 'scale(1)' },
          '50%': { opacity: '0.9', transform: 'scale(1.08)' }
        },
        shake: {
          '0%, 100%': { transform: 'translateX(0)' },
          '20%': { transform: 'translateX(-6px)' },
          '40%': { transform: 'translateX(6px)' },
          '60%': { transform: 'translateX(-4px)' },
          '80%': { transform: 'translateX(4px)' }
        },
        // Animasi lencana level Anggota 1.0 (awalan r1-).
        'r1-masuk': {
          '0%': { opacity: '0', transform: 'scale(0.92)' },
          '100%': { opacity: '1', transform: 'scale(1)' }
        },
        'r1-goyang': {
          '0%, 100%': { transform: 'rotate(0deg)' },
          '25%': { transform: 'rotate(3deg)' },
          '75%': { transform: 'rotate(-3deg)' }
        },
        'r1-cincin': {
          '0%': { strokeDashoffset: 'var(--r1-k)' },
          '100%': { strokeDashoffset: 'var(--r1-sisa)' }
        },
        'r1-kilau': {
          '0%': { transform: 'translateX(-120%) skewX(-12deg)', opacity: '0' },
          '30%': { opacity: '1' },
          '100%': { transform: 'translateX(260%) skewX(-12deg)', opacity: '0' }
        },
        'r1-daun': {
          '0%': { opacity: '0', transform: 'translate(0, 0) rotate(0deg) scale(0.4)' },
          '15%': { opacity: '1' },
          '100%': { opacity: '0', transform: 'translate(var(--r1-dx), var(--r1-dy)) rotate(var(--r1-rot)) scale(1)' }
        },
        'r1-toast': {
          '0%': { opacity: '0', transform: 'translateY(-8px)' },
          '10%, 85%': { opacity: '1', transform: 'translateY(0)' },
          '100%': { opacity: '0', transform: 'translateY(-4px)' }
        },
        'scan-laser': {
          '0%, 100%': { top: '6px', opacity: '0' },
          '10%': { opacity: '1' },
          '50%': { top: 'calc(100% - 8px)', opacity: '1' },
          '60%': { opacity: '0' }
        }
      },
      animation: {
        'fade-in': 'fade-in 200ms ease-out both',
        'fade-up': 'fade-up 0.6s cubic-bezier(0.16, 1, 0.3, 1) both',
        float: 'float 3.5s ease-in-out infinite',
        'pulse-glow': 'pulse-glow 2.8s ease-in-out infinite',
        shake: 'shake 0.4s ease-in-out',
        'r1-masuk': 'r1-masuk 400ms ease-out backwards',
        'r1-goyang': 'r1-goyang 1.6s ease-in-out 450ms 3',
        'r1-cincin': 'r1-cincin 800ms ease-out 800ms backwards',
        'r1-kilau': 'r1-kilau 900ms ease-in-out 200ms both',
        'r1-daun': 'r1-daun 1.2s ease-out both',
        'r1-toast': 'r1-toast 6s ease-out both',
        'scan-laser': 'scan-laser 2s cubic-bezier(0.4, 0, 0.6, 1) infinite'
      }
    }
  },
  plugins: []
};

export default config;
