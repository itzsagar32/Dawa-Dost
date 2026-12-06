Place the two source CSVs here:

1. A-Z Medicine Dataset of India (Kaggle)
   Expected columns: name, price, manufacturer_name, pack_size_label,
   short_composition1, short_composition2, Is_discontinued

2. Jan Aushadhi product list (Kaggle / government source)
   Expected columns: drug code, generic name, unit size, MRP

These files are gitignored — do not commit them. Run:

  npm run build-data

to generate data/medicines.json and data/janaushadhi.json from these CSVs.
