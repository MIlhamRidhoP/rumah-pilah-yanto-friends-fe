import type { AuthUser } from '@green-community/types';
import type { SessionEndReason } from '@/lib/session-retry';

declare module 'next-auth' {
  interface User extends AuthUser {
    accessToken: string;
    refreshToken: string;
  }

  interface Session {
    accessToken: string;
    error?: 'RefreshFailed';
    /** UI06: alasan sesi berakhir bila `error` terisi; kosong bila tidak diketahui (mis. gangguan jaringan). */
    endReason?: SessionEndReason;
    user: AuthUser;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    accessToken: string;
    refreshToken: string;
    accessTokenExpires: number;
    authUser: AuthUser;
    error?: 'RefreshFailed';
    endReason?: SessionEndReason;
  }
}
