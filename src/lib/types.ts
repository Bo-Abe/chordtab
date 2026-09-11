/**
 * Types de la base. Écrits à la main pour rester alignés sur
 * supabase/migrations/0001_init.sql (regénérables avec `supabase gen types`).
 */

export type SongStatus = 'draft' | 'pending' | 'published' | 'rejected';
export type UserRole = 'user' | 'admin';
export type SongVisibility = 'public' | 'private';

export type Profile = {
  id: string;
  username: string;
  display_name: string;
  role: UserRole;
  avatar_url: string | null;
  bio: string | null;
  created_at: string;
}

export type Song = {
  id: string;
  author_id: string;
  slug: string;
  title: string;
  artist: string;
  album: string | null;
  year: number | null;
  song_key: string | null;
  capo: number;
  content: string;
  video_url: string | null;
  cover_url: string | null;
  /** code d'une ligne de `countries`, ou null si non renseigné */
  country: string | null;
  /** code d'une ligne de `genres`, ou null si non renseigné */
  genre: string | null;
  /**
   * La chanson contient-elle une tablature ? **Colonne générée** par la base
   * depuis `content` : en lecture seule, jamais envoyée en écriture.
   */
  has_tab: boolean;
  /** horodatage de mise en avant par un admin ; null = pas en avant */
  featured_at: string | null;
  visibility: SongVisibility;
  status: SongStatus;
  review_note: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  published_at: string | null;
  rights_ack: boolean;
  created_at: string;
  updated_at: string;
}

export type Country = {
  code: string;
  label_fr: string;
  label_en: string;
  position: number;
  created_at: string;
}

export type Genre = {
  code: string;
  label: string;
  position: number;
  created_at: string;
}

export type SongLike = {
  song_id: string;
  user_id: string;
  created_at: string;
}

/** Ligne de `songs_listing` : chanson + auteur + libellés de pays + j'aime. */
export type SongListing = Song & {
  author_username: string;
  author_name: string;
  country_fr: string | null;
  country_en: string | null;
  genre_label: string | null;
  likes_count: number;
}

export type Playlist = {
  id: string;
  owner_id: string;
  name: string;
  description: string | null;
  is_public: boolean;
  created_at: string;
  updated_at: string;
}

/** Playlist enrichie par la vue `playlists_listing`. */
export type PlaylistListing = Playlist & {
  owner_username: string;
  owner_name: string;
  items_count: number;
  /** vidéo de la première chanson qui en porte une : sert de vignette */
  cover_video_url: string | null;
  first_slug: string | null;
  first_title: string | null;
}

export type PlaylistItem = {
  playlist_id: string;
  song_id: string;
  position: number;
  added_at: string;
}

export type Favorite = {
  user_id: string;
  song_id: string;
  created_at: string;
}

type Insert<T, Optional extends keyof T> = Omit<T, Optional> & Partial<Pick<T, Optional>>;

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: Insert<Profile, 'role' | 'bio' | 'avatar_url' | 'created_at' | 'display_name' | 'username'>;
        Update: Partial<Profile>;
        Relationships: [];
      };
      songs: {
        Row: Song;
        Insert: Insert<
          Song,
          | 'id'
          | 'slug'
          // générée : présente en lecture, refusée en écriture par la base
          | 'has_tab'
          | 'album'
          | 'year'
          | 'song_key'
          | 'capo'
          | 'video_url'
          | 'cover_url'
          | 'country'
          | 'genre'
          | 'featured_at'
          | 'visibility'
          | 'status'
          | 'review_note'
          | 'reviewed_by'
          | 'reviewed_at'
          | 'published_at'
          | 'rights_ack'
          | 'created_at'
          | 'updated_at'
        >;
        Update: Partial<Song>;
        Relationships: [
          {
            foreignKeyName: 'songs_author_id_fkey';
            columns: ['author_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'songs_reviewed_by_fkey';
            columns: ['reviewed_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          }
        ];
      };
      playlists: {
        Row: Playlist;
        Insert: Insert<Playlist, 'id' | 'description' | 'is_public' | 'created_at' | 'updated_at'>;
        Update: Partial<Playlist>;
        Relationships: [
          {
            foreignKeyName: 'playlists_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          }
        ];
      };
      playlist_items: {
        Row: PlaylistItem;
        Insert: Insert<PlaylistItem, 'position' | 'added_at'>;
        Update: Partial<PlaylistItem>;
        Relationships: [
          {
            foreignKeyName: 'playlist_items_playlist_id_fkey';
            columns: ['playlist_id'];
            isOneToOne: false;
            referencedRelation: 'playlists';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'playlist_items_song_id_fkey';
            columns: ['song_id'];
            isOneToOne: false;
            referencedRelation: 'songs';
            referencedColumns: ['id'];
          }
        ];
      };
      genres: {
        Row: Genre;
        Insert: Insert<Genre, 'position' | 'created_at'>;
        Update: Partial<Genre>;
        Relationships: [];
      };
      countries: {
        Row: Country;
        Insert: Insert<Country, 'position' | 'created_at'>;
        Update: Partial<Country>;
        Relationships: [];
      };
      song_likes: {
        Row: SongLike;
        Insert: Insert<SongLike, 'created_at'>;
        Update: Partial<SongLike>;
        Relationships: [
          {
            foreignKeyName: 'song_likes_song_id_fkey';
            columns: ['song_id'];
            isOneToOne: false;
            referencedRelation: 'songs';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'song_likes_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          }
        ];
      };
      favorites: {
        Row: Favorite;
        Insert: Insert<Favorite, 'created_at'>;
        Update: Partial<Favorite>;
        Relationships: [
          {
            foreignKeyName: 'favorites_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'favorites_song_id_fkey';
            columns: ['song_id'];
            isOneToOne: false;
            referencedRelation: 'songs';
            referencedColumns: ['id'];
          }
        ];
      };
    };
    Views: {
      songs_listing: {
        Row: SongListing;
        Relationships: [];
      };
      playlists_listing: {
        Row: PlaylistListing;
        Relationships: [];
      };
    };
    Functions: {
      is_admin: { Args: Record<string, never>; Returns: boolean };
      song_favorite_count: { Args: { p_song_id: string }; Returns: number };
      reorder_playlist: { Args: { p_playlist: string; p_song_ids: string[] }; Returns: undefined };
    };
    Enums: {
      song_status: SongStatus;
      user_role: UserRole;
      song_visibility: SongVisibility;
    };
    CompositeTypes: Record<never, never>;
  };
}

/** Chanson + auteur, tel que renvoyé par les requêtes de listing. */
export type SongWithAuthor = Song & {
  author: Pick<Profile, 'id' | 'username' | 'display_name'> | null;
};
