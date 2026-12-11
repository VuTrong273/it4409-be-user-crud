export const errorHandler = (err, req, res, next) => {
  console.error("Error:", err.message);

  // Lỗi trùng trường unique
  if (err.code === 11000) {
    return res.status(400).json({
      error: "Email đã tồn tại, vui lòng sử dụng email khác"
    });
  }

  // Lỗi sai định dạng ObjectId hoặc ép kiểu dữ liệu
  if (err.name === "CastError") {
    return res.status(400).json({
      error: `Giá trị không hợp lệ cho trường ${err.path}`
    });
  }

  // Lỗi vi phạm ràng buộc Schema
  if (err.name === "ValidationError") {
    return res.status(400).json({
      error: err.message
    });
  }

  res.status(err.status || 500).json({
    error: err.message || "Lỗi máy chủ nội bộ"
  });
};