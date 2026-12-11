import mongoose from "mongoose";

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

export default User;