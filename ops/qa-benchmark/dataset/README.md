# QA Benchmark Local Dataset

Thư mục này chứa các bộ ảnh thực tế (dung lượng lớn, ~22 GB) phục vụ test offline trên máy local (AI Face/Bib benchmark, E2E test, batch ingest).

- Toàn bộ ảnh và thư mục con trong `ops/qa-benchmark/dataset/` được cấu hình bỏ qua trong `.gitignore` để giữ repository GitHub gọn nhẹ.
- Khi thiết lập trên máy mới, đặt các thư mục dataset (ví dụ `Dataset_Pickleball_NoBib/`) vào đây rồi chạy các script kiểm thử trong `ops/qa-benchmark/`.
