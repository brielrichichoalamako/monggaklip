import type { DefaultSession } from "next-auth";
import type { Role } from "@/lib/constants";

// Augmentasi harus diarahkan ke modul asli (@auth/core), karena next-auth hanya meneruskannya.

declare module "@auth/core/types" {
  interface Session {
    user: {
      id: string;
      role: Role;
    } & DefaultSession["user"];
  }

  interface User {
    role?: Role;
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    id?: string;
    role?: Role;
    /** Waktu terakhir status user dicek ulang ke database (ms epoch). */
    checkedAt?: number;
    /** true jika akun dinonaktifkan atau dihapus sejak login. */
    revoked?: boolean;
  }
}
