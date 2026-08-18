import pathlib

p = pathlib.Path('app/modules/inspeksi/models/inspeksi.py')
text = p.read_text(encoding='utf-8')

# Remove the broken properties at the end
bad_prop = """
    @property
    def nama_lokasi(self):
        return self.lokasi.nama_lokasi if self.lokasi else None

    @property
    def nama_inspektor(self):
        return self.user.nama_lengkap if self.user else None
"""
text = text.replace(bad_prop, "")

# Insert properties inside the class
insert_target = '    maintenances      = relationship("InsMaintenance", back_populates="inspeksi", cascade="all, delete-orphan")'

good_prop = """    maintenances      = relationship("InsMaintenance", back_populates="inspeksi", cascade="all, delete-orphan")

    @property
    def nama_lokasi(self):
        return self.lokasi.nama_lokasi if self.lokasi else None

    @property
    def nama_inspektor(self):
        return self.user.nama_lengkap if self.user else None"""

text = text.replace(insert_target, good_prop)

p.write_text(text, encoding='utf-8')
