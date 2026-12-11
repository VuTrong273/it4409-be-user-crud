import mongoose from "mongoose";
import User from "../models/userModel.js";

function validateObjectId(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    const error = new Error("ID không hợp lệ");
    error.status = 400;
    throw error;
  }
}

// Tạo regex khớp đồng thời dấu kiểu cũ và kiểu mới (hóa <-> hoá, hòa <-> hoà, thủy <-> thuỷ...)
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

export const userService = {
  async getAllUsers({ page, limit, search }) {
    const validPage = Math.max(1, parseInt(page) || 1);
    const validLimit = Math.min(50, Math.max(1, parseInt(limit) || 5));
    const keyword = (search || "").trim();

    const searchPattern = keyword ? buildVietnameseSearchRegex(keyword) : "";

    const filter = searchPattern
      ? {
          $or: [
            { name: { $regex: searchPattern,$options: "i" } },
            { email: { $regex: searchPattern,$options: "i" } },
            { address: { $regex: searchPattern,$options: "i" } }
          ]
        }
      : {};

    const skip = (validPage - 1) * validLimit;

    const [users, total] = await Promise.all([
      User.find(filter).skip(skip).limit(validLimit),
      User.countDocuments(filter)
    ]);

    const totalPages = Math.ceil(total / validLimit);

    return {
      page: validPage,
      limit: validLimit,
      total,
      totalPages,
      data: users
    };
  },

  async getUserById(id) {
    validateObjectId(id);
    const user = await User.findById(id);
    if (!user) {
      const error = new Error("Không tìm thấy người dùng");
      error.status = 404;
      throw error;
    }
    return user;
  },

  async createUser(data) {
    const payload = {
      name: typeof data.name === "string" ? data.name.normalize("NFC").trim() : data.name,
      age: data.age === "" || data.age === null ? null : Number(data.age),
      email: typeof data.email === "string" ? data.email.normalize("NFC").trim() : data.email,
      address: typeof data.address === "string" ? data.address.normalize("NFC").trim() : data.address
    };
    return await User.create(payload);
  },

  async updateUser(id, data) {
    validateObjectId(id);

    const updateFields = {};
    if (data.name !== undefined) {
      updateFields.name = typeof data.name === "string" ? data.name.normalize("NFC").trim() : data.name;
    }
    if (data.age !== undefined) {
      updateFields.age = data.age === "" || data.age === null ? null : Number(data.age);
    }
    if (data.email !== undefined) {
      updateFields.email = typeof data.email === "string" ? data.email.normalize("NFC").trim() : data.email;
    }
    if (data.address !== undefined) {
      updateFields.address = typeof data.address === "string" ? data.address.normalize("NFC").trim() : data.address;
    }

    const updatedUser = await User.findByIdAndUpdate(id, updateFields, {
      new: true,
      runValidators: true
    });

    if (!updatedUser) {
      const error = new Error("Không tìm thấy người dùng");
      error.status = 404;
      throw error;
    }
    return updatedUser;
  },

  async deleteUser(id) {
    validateObjectId(id);
    const deletedUser = await User.findByIdAndDelete(id);
    if (!deletedUser) {
      const error = new Error("Không tìm thấy người dùng");
      error.status = 404;
      throw error;
    }
    return deletedUser;
  }
};