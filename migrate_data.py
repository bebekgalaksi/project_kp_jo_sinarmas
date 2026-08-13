import psycopg2
import psycopg2.extras
import sys

# ==============================================================================
# KONFIGURASI DATABASE
# Sesuaikan credential di bawah ini sebelum menjalankan skrip.
# Pastikan ekstensi pgcrypto sudah diaktifkan di db_gabungan, dan tabel
# sudah dibuat (menjalankan init_combined.sql).
# ==============================================================================

DB_FTW = {
    "dbname": "fittowork",
    "user": "postgres",
    "password": "dika",
    "host": "localhost",
    "port": "5432"
}

DB_INS = {
    "dbname": "magang",
    "user": "postgres",
    "password": "dika",
    "host": "localhost",
    "port": "5432"
}

DB_GABUNGAN = {
    "dbname": "gabungan",
    "user": "postgres",
    "password": "dika",
    "host": "localhost",
    "port": "5432"
}

def migrate():
    try:
        conn_ftw = psycopg2.connect(**DB_FTW)
        conn_ins = psycopg2.connect(**DB_INS)
        conn_gab = psycopg2.connect(**DB_GABUNGAN)
    except Exception as e:
        print(f"Gagal koneksi ke database. Pastikan DB aktif dan kredensial benar.\nError: {e}")
        sys.exit(1)
        
    cur_ftw = conn_ftw.cursor(cursor_factory=psycopg2.extras.DictCursor)
    cur_ins = conn_ins.cursor(cursor_factory=psycopg2.extras.DictCursor)
    cur_gab = conn_gab.cursor(cursor_factory=psycopg2.extras.DictCursor)

    print("Mulai proses migrasi...")

    # 1. MIGRASI USERS & ROLES
    cur_gab.execute("SELECT role_name, role_id FROM roles")
    roles_map = {row['role_name']: row['role_id'] for row in cur_gab.fetchall()}

    ftw_role_mapping = {
        'petugas_medis': 'ftw_petugas_medis',
        'ehfs': 'ftw_ehfs',
        'safety': 'ftw_safety',
        'master': 'superadmin'
    }
    
    ins_role_mapping = {
        'Supervisor': 'ins_supervisor',
        'Inspektor': 'ins_inspektor',
        'User': 'ins_user',
        'master': 'superadmin'
    }

    cur_ftw.execute("SELECT * FROM users")
    ftw_users = cur_ftw.fetchall()
    
    cur_ins.execute("SELECT * FROM users")
    ins_users = cur_ins.fetchall()

    merged_users = {}
    
    # Helper to find existing user by name OR email
    def find_user(nama, email):
        if nama in merged_users:
            return nama
        if email:
            for k, v in merged_users.items():
                if v['email'] == email:
                    return k
        return None

    for u in ftw_users:
        nama = u['nama_lengkap'].strip().lower()
        key = find_user(nama, u['email'])
        
        if not key:
            merged_users[nama] = {
                'nama_lengkap': u['nama_lengkap'],
                'password': u['password'],
                'email': u['email'],
                'ftw_id': u['user_id'],
                'ins_id': None,
                'roles': set()
            }
            key = nama
        else:
            merged_users[key]['ftw_id'] = u['user_id']
            if not merged_users[key]['email'] and u['email']:
                merged_users[key]['email'] = u['email']
                
        new_role = ftw_role_mapping.get(u['role'])
        if new_role:
            merged_users[key]['roles'].add(new_role)

    for u in ins_users:
        nama = u['nama_lengkap'].strip().lower()
        key = find_user(nama, u['email'])
        
        if not key:
            merged_users[nama] = {
                'nama_lengkap': u['nama_lengkap'],
                'password': u['password'],
                'email': u['email'],
                'ftw_id': None,
                'ins_id': u['user_id'],
                'roles': set()
            }
            key = nama
        else:
            merged_users[key]['ins_id'] = u['user_id']
            if not merged_users[key]['email'] and u['email']:
                merged_users[key]['email'] = u['email']
                
        new_role = ins_role_mapping.get(u['role'])
        if new_role:
            merged_users[key]['roles'].add(new_role)

    ins_old_to_new_id = {}
    ftw_old_to_new_id = {}

    for nama, data in merged_users.items():
        cur_gab.execute("""
            INSERT INTO users (nama_lengkap, email, password)
            VALUES (%s, %s, %s)
            ON CONFLICT (nama_lengkap) DO UPDATE 
            SET email = COALESCE(users.email, EXCLUDED.email)
            RETURNING user_id
        """, (data['nama_lengkap'], data['email'], data['password']))
        
        row = cur_gab.fetchone()
        if row:
            new_user_id = row['user_id']
        else:
            cur_gab.execute("SELECT user_id FROM users WHERE nama_lengkap = %s", (data['nama_lengkap'],))
            new_user_id = cur_gab.fetchone()['user_id']

        if data['ftw_id']: ftw_old_to_new_id[data['ftw_id']] = new_user_id
        if data['ins_id']: ins_old_to_new_id[data['ins_id']] = new_user_id

        cur_gab.execute("""
            INSERT INTO _migration_user_map (new_user_id, old_ftw_id, old_ins_id)
            VALUES (%s, %s, %s)
        """, (new_user_id, data['ftw_id'], data['ins_id']))

        for r in data['roles']:
            role_id = roles_map.get(r)
            if role_id:
                cur_gab.execute("""
                    INSERT INTO user_roles (user_id, role_id)
                    VALUES (%s, %s)
                    ON CONFLICT DO NOTHING
                """, (new_user_id, role_id))

    print(f"Berhasil migrasi {len(merged_users)} users.")

    def migrate_table(cursor_src, cursor_tgt, src_table, tgt_table):
        cursor_src.execute(f"SELECT * FROM {src_table}")
        rows = cursor_src.fetchall()
        if not rows: return
        
        cols = list(rows[0].keys())
        col_names = ", ".join(cols)
        placeholders = ", ".join(["%s"] * len(cols))
        
        insert_query = f"INSERT INTO {tgt_table} ({col_names}) VALUES ({placeholders}) ON CONFLICT DO NOTHING"
        
        data_to_insert = [tuple(row[col] for col in cols) for row in rows]
        psycopg2.extras.execute_batch(cursor_tgt, insert_query, data_to_insert)
        
        pk_col = cols[0]
        cursor_tgt.execute(f"SELECT setval(pg_get_serial_sequence('{tgt_table}', '{pk_col}'), COALESCE(MAX({pk_col}), 1) + 1, false) FROM {tgt_table};")
        print(f"Migrated {len(rows)} rows from {src_table} to {tgt_table}")

    print("Migrasi data Fit to Work...")
    migrate_table(cur_ftw, cur_gab, "asal", "ftw_asal")
    migrate_table(cur_ftw, cur_gab, "karyawan", "ftw_karyawan")
    migrate_table(cur_ftw, cur_gab, "vendor", "ftw_vendor")
    migrate_table(cur_ftw, cur_gab, "pekerjaan", "ftw_pekerjaan")
    migrate_table(cur_ftw, cur_gab, "pekerja", "ftw_pekerja")
    migrate_table(cur_ftw, cur_gab, "kesehatan", "ftw_kesehatan")

    print("Migrasi data Inspeksi...")
    migrate_table(cur_ins, cur_gab, "lokasi", "ins_lokasi")

    cur_ins.execute("SELECT * FROM inspeksi")
    inspeksi_rows = cur_ins.fetchall()
    if inspeksi_rows:
        cols = list(inspeksi_rows[0].keys())
        col_names = ", ".join(cols)
        placeholders = ", ".join(["%s"] * len(cols))
        insert_query = f"INSERT INTO ins_inspeksi ({col_names}) VALUES ({placeholders}) ON CONFLICT DO NOTHING"
        
        data_to_insert = []
        for row in inspeksi_rows:
            new_row = list(row)
            user_id_idx = cols.index('user_id')
            old_user_id = new_row[user_id_idx]
            new_row[user_id_idx] = ins_old_to_new_id.get(old_user_id, 1) 
            data_to_insert.append(tuple(new_row))
            
        psycopg2.extras.execute_batch(cur_gab, insert_query, data_to_insert)
        cur_gab.execute("SELECT setval(pg_get_serial_sequence('ins_inspeksi', 'inspeksi_id'), COALESCE(MAX(inspeksi_id), 1) + 1, false) FROM ins_inspeksi;")
        print(f"Migrated {len(data_to_insert)} rows to ins_inspeksi")

    migrate_table(cur_ins, cur_gab, "detail_emergency_lamp", "ins_detail_emergency_lamp")
    migrate_table(cur_ins, cur_gab, "detail_safety_shower", "ins_detail_safety_shower")
    migrate_table(cur_ins, cur_gab, "detail_spill_kit", "ins_detail_spill_kit")
    migrate_table(cur_ins, cur_gab, "inspeksi_temuan", "ins_inspeksi_temuan")

    cur_ins.execute("SELECT * FROM maintenance")
    maint_rows = cur_ins.fetchall()
    if maint_rows:
        cols = list(maint_rows[0].keys())
        col_names = ", ".join(cols)
        placeholders = ", ".join(["%s"] * len(cols))
        insert_query = f"INSERT INTO ins_maintenance ({col_names}) VALUES ({placeholders}) ON CONFLICT DO NOTHING"
        
        data_to_insert = []
        for row in maint_rows:
            new_row = list(row)
            user_id_idx = cols.index('user_id')
            old_user_id = new_row[user_id_idx]
            new_row[user_id_idx] = ins_old_to_new_id.get(old_user_id, 1) 
            data_to_insert.append(tuple(new_row))
            
        psycopg2.extras.execute_batch(cur_gab, insert_query, data_to_insert)
        cur_gab.execute("SELECT setval(pg_get_serial_sequence('ins_maintenance', 'maintenance_id'), COALESCE(MAX(maintenance_id), 1) + 1, false) FROM ins_maintenance;")
        print(f"Migrated {len(data_to_insert)} rows to ins_maintenance")

    conn_gab.commit()
    print("Migrasi selesai dengan sukses!")

    cur_ftw.close(); conn_ftw.close()
    cur_ins.close(); conn_ins.close()
    cur_gab.close(); conn_gab.close()

if __name__ == "__main__":
    migrate()

