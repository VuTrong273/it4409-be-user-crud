const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

const app = express();
const PORT = process.env.PORT || 3001;

const DB_URI =
  process.env.DB_URI ||
  "mongodb+srv://20235234:111213@cluster0.sp8qv9h.mongodb.net/it4409?retryWrites=true&w=majority";

// Middlewares
app.use(cors());
app.use(express.json());

// 1. Schema & Model
const UserSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, "Tên không được để trống"],
    minlength: [2, "Tên phải có ít nhất 2 ký tự"],
    trim: true
  },
  age: {
    type: Number,
    required: [true, "Tuổi không được để trống"],
    min: [0, "Tuổi phải >= 0"],
    validate: {
      validator: Number.isInteger,
      message: "Tuổi phải là số nguyên"
    }
  },
  email: {
    type: String,
    required: [true, "Email không được để trống"],
    unique: true,
    trim: true,
    match: [/^\S+@\S+\.\S+$/, "Email không hợp lệ"]
  },
  address: {
    type: String,
    trim: true
  }
});

const User = mongoose.model("User", UserSchema);

// Helper functions
function validateObjectId(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    const error = new Error("ID không hợp lệ");
    error.status = 400;
    throw error;
  }
}

function buildVietnameseSearchRegex(keyword) {
  let pattern = keyword
    .normalize("NFC")
    .toLowerCase()
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const tonePairs = [
    ["óa", "oá"], ["òa", "oà"], ["ỏa", "oả"], ["õa", "oã"], ["ọa", "oạ"],
    ["óe", "oé"], ["òe", "oè"], ["ỏe", "oẻ"], ["õe", "oẽ"], ["ọe", "oẹ"],
    ["úy", "uý"], ["ùy", "uỳ"], ["ủy", "uỷ"], ["ũy", "uỹ"], ["ụy", "uỵ"]
  ];
  for (const [oldStyle, newStyle] of tonePairs) {
    const pairRegex = new RegExp(`${oldStyle}|${newStyle}`, "g");
    pattern = pattern.replace(pairRegex, `(?:${oldStyle}|${newStyle})`);
  }
  return pattern;
}

// API Endpoints
// GET: Lấy danh sách
app.get("/api/users", async (req, res, next) => {
  try {
    const validPage = Math.max(1, parseInt(req.query.page) || 1);
    const validLimit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 5));
    const keyword = (req.query.search || "").trim();
    const searchPattern = keyword ? buildVietnameseSearchRegex(keyword) : "";
    const filter = searchPattern
      ? {
          $or: [
            { name: { $regex: searchPattern, $options: "i" } },
            { email: { $regex: searchPattern, $options: "i" } },
            { address: { $regex: searchPattern, $options: "i" } }
          ]
        }
      : {};
    const skip = (validPage - 1) * validLimit;
    const [users, total] = await Promise.all([
      User.find(filter).skip(skip).limit(validLimit),
      User.countDocuments(filter)
    ]);
    const totalPages = Math.ceil(total / validLimit);
    res.status(200).json({
      page: validPage,
      limit: validLimit,
      total,
      totalPages,
      data: users
    });
  } catch (err) {
    next(err);
  }
});

// GET: Lấy user theo ID
app.get("/api/users/:id", async (req, res, next) => {
  try {
    validateObjectId(req.params.id);
    const user = await User.findById(req.params.id);
    if (!user) {
      const error = new Error("Không tìm thấy người dùng");
      error.status = 404;
      throw error;
    }
    res.status(200).json({ data: user });
  } catch (err) {
    next(err);
  }
});

// POST: Tạo user mới
app.post("/api/users", async (req, res, next) => {
  try {
    const { name, age, email, address } = req.body;
    const payload = {
      name: typeof name === "string" ? name.normalize("NFC").trim() : name,
      age: age === "" || age === null ? null : Number(age),
      email: typeof email === "string" ? email.normalize("NFC").trim() : email,
      address: typeof address === "string" ? address.normalize("NFC").trim() : address
    };
    const newUser = await User.create(payload);
    res.status(201).json({
      message: "Tạo người dùng thành công",
      data: newUser
    });
  } catch (err) {
    next(err);
  }
});

// PUT: Cập nhật user
app.put("/api/users/:id", async (req, res, next) => {
  try {
    validateObjectId(req.params.id);
    const { name, age, email, address } = req.body;
    const updateFields = {};
    if (name !== undefined) {
      updateFields.name = typeof name === "string" ? name.normalize("NFC").trim() : name;
    }
    if (age !== undefined) {
      updateFields.age = age === "" || age === null ? null : Number(age);
    }
    if (email !== undefined) {
      updateFields.email = typeof email === "string" ? email.normalize("NFC").trim() : email;
    }
    if (address !== undefined) {
      updateFields.address = typeof address === "string" ? address.normalize("NFC").trim() : address;
    }
    const updatedUser = await User.findByIdAndUpdate(req.params.id, updateFields, {
      new: true,
      runValidators: true
    });
    if (!updatedUser) {
      return res.status(404).json({ error: "Không tìm thấy người dùng" });
    }
    res.status(200).json({
      message: "Cập nhật người dùng thành công",
      data: updatedUser
    });
  } catch (err) {
    next(err);
  }
});

// DELETE: Xóa user
app.delete("/api/users/:id", async (req, res, next) => {
  try {
    validateObjectId(req.params.id);
    const deletedUser = await User.findByIdAndDelete(req.params.id);
    if (!deletedUser) {
      return res.status(404).json({ error: "Không tìm thấy người dùng" });
    }
    res.status(200).json({ message: "Xóa người dùng thành công" });
  } catch (err) {
    next(err);
  }
});

// Error-Handling Middleware
app.use((err, req, res, next) => {
  console.error("Error:", err.message);
  if (err.code === 11000) {
    return res.status(400).json({
      error: "Email đã tồn tại, vui lòng sử dụng email khác"
    });
  }
  if (err.name === "CastError") {
    return res.status(400).json({
      error: `Giá trị không hợp lệ cho trường ${err.path}`
    });
  }
  if (err.name === "ValidationError") {
    return res.status(400).json({
      error: err.message
    });
  }
  res.status(err.status || 500).json({
    error: err.message || "Lỗi máy chủ nội bộ"
  });
});

mongoose
  .connect(DB_URI)
  .then(() => {
    console.log("Connected to MongoDB");
    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("MongoDB Error:", err);
    process.exit(1);
  });