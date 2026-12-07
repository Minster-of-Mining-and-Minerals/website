const bcrypt = require("bcrypt");
const { User } = require("../../models");

const MIN_PASSWORD_LENGTH = 8; // same rule as password reset

exports.changePassword = async (req, res) => {
  let t;
  try {
    const userId = req.user.user_id;
    const { current_password, new_password, confirm_password, confirm_change } =
      req.body;

    
    if (!current_password || !new_password || !confirm_password) {
      return res.status(400).json({
        success: false,
        message: "Current, new, and confirm passwords are required",
      });
    }

    // Require explicit confirmation
    if (confirm_change !== true) {
      return res.status(400).json({
        success: false,
        message:
          "Password change not confirmed. Please confirm before proceeding.",
      });
    }

    // Check if new and confirm password match
    if (new_password !== confirm_password) {
      return res.status(400).json({
        success: false,
        message: "New password and confirm password do not match",
      });
    }

    if (typeof new_password !== "string" || new_password.length < MIN_PASSWORD_LENGTH) {
      return res.status(400).json({
        success: false,
        message: `New password must be at least ${MIN_PASSWORD_LENGTH} characters`,
      });
    }

    // Opened only after validation, so rejected requests don't hold a connection.
    t = await User.sequelize.transaction();

    // Fetch user
    const user = await User.findOne({
      where: { user_id: userId, is_active: true },
      transaction: t,
    });
    if (!user) {
      await t.rollback();
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    // Verify current password
    const isMatch = await bcrypt.compare(current_password, user.password);
    if (!isMatch) {
      await t.rollback();
      return res
        .status(400)
        .json({ success: false, message: "Incorrect current password" });
    }

    // Prevent using same password
    const isSame = await bcrypt.compare(new_password, user.password);
    if (isSame) {
      await t.rollback();
      return res
        .status(400)
        .json({
          success: false,
          message: "New password cannot be same as old password",
        });
    }

    const hashedPassword = await bcrypt.hash(new_password, 10);
    await user.update(
      {
        password: hashedPassword,
        password_changed_at: new Date(),
        is_first_logged_in: false,
        updated_at: new Date(),
      },
      { transaction: t }
    );

    await t.commit();
    return res.status(200).json({
      success: true,
      message: "Password changed successfully",
    });
  } catch (error) {
    if (t && !t.finished) await t.rollback();
    console.error("Change password error:", error);
    return res.status(500).json({
      success: false,
      message: "Error changing password",
      error: error.message,
    });
  }
};
