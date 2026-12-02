import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import prisma from '../../config/db.js';

const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-pharmacy-jwt-key-2025';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

export const generateToken = (payload) => {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
};

export const unifiedLogin = async ({ email, emailOrPhone, identifier, phone, password }) => {
  const input = String(email || emailOrPhone || identifier || phone || '').trim();
  if (!input || !password) {
    throw new Error('Email/Phone and password are required');
  }

  // 1. Try finding Staff / Admin / Pharmacist in User table
  const user = await prisma.user.findFirst({
    where: {
      email: { equals: input, mode: 'insensitive' },
    },
  });

  if (user) {
    const isMatch =
      (await bcrypt.compare(password, user.password).catch(() => false)) ||
      user.password === password;

    if (isMatch) {
      const rawRole = String(user.role || 'owner').toLowerCase();
      const userRole = rawRole === 'staff' ? 'staff' : 'owner';
      const token = generateToken({
        id: user.id,
        email: user.email,
        role: userRole,
        type: 'user',
      });

      const userData = {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone || null,
        role: userRole,
        profilePicture: user.profilePicture,
        type: 'user',
      };

      return {
        token,
        role: userRole,
        type: 'user',
        user: userData,
      };
    }
  }

  // 2. Try finding Customer in Customer table (by phone or email)
  const customer = await prisma.customer.findFirst({
    where: {
      OR: [
        { email: { equals: input, mode: 'insensitive' } },
        { phone: input },
      ],
    },
  });

  if (customer) {
    if (!customer.password) {
      throw new Error('No password set for this customer account. Please set a password first.');
    }

    const isMatch =
      (await bcrypt.compare(password, customer.password).catch(() => false)) ||
      customer.password === password;

    if (isMatch) {
      const token = generateToken({
        id: customer.id,
        name: customer.name,
        phone: customer.phone,
        email: customer.email,
        type: 'customer',
        role: 'customer',
      });

      const customerData = {
        id: customer.id,
        name: customer.name,
        phone: customer.phone,
        email: customer.email,
        address: customer.address,
        type: 'customer',
        role: 'customer',
      };

      return {
        token,
        role: 'customer',
        type: 'customer',
        customer: customerData,
      };
    }
  }

  throw new Error('Invalid email/phone or password');
};

export const loginStaffOrAdmin = async (credentials) => {
  return unifiedLogin(credentials);
};

export const registerStaffOrAdmin = async ({ name, email, password, role = 'owner' }) => {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new Error('Email is already registered');
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: {
      name,
      email,
      password: hashedPassword,
      role: 'owner',
    },
  });

  const token = generateToken({
    id: user.id,
    email: user.email,
    role: 'owner',
    type: 'user',
  });

  return {
    token,
    role: 'owner',
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  };
};

export const registerCustomerUser = async ({ name, phone, email, password, address }) => {
  const existingPhone = await prisma.customer.findUnique({ where: { phone } });
  if (existingPhone) {
    throw new Error('Mobile phone number is already registered');
  }

  if (email) {
    const existingEmail = await prisma.customer.findUnique({ where: { email } });
    if (existingEmail) {
      throw new Error('Email address is already registered');
    }
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const customer = await prisma.customer.create({
    data: {
      name,
      phone,
      email: email || null,
      password: hashedPassword,
      address: address ? (typeof address === 'string' ? address : JSON.stringify(address)) : null,
    },
  });

  const token = generateToken({
    id: customer.id,
    name: customer.name,
    phone: customer.phone,
    type: 'customer',
    role: 'customer',
  });

  return {
    token,
    customer: {
      id: customer.id,
      name: customer.name,
      phone: customer.phone,
      email: customer.email,
      address: customer.address,
    },
  };
};

export const loginCustomerUser = async (credentials) => {
  return unifiedLogin(credentials);
};

export const updateUserProfile = async (currentUser, { name, email, phone, password, profilePicture, address }) => {
  const userId = currentUser.id;

  if (currentUser.type === 'customer' || currentUser.role === 'customer') {
    let serializedAddress = undefined;
    if (address !== undefined) {
      if (Array.isArray(address)) {
        serializedAddress = JSON.stringify(address.map((a) => a.trim()).filter(Boolean));
      } else if (typeof address === 'string') {
        serializedAddress = JSON.stringify([address.trim()]);
      }
    }

    const updateData = {};
    if (name) updateData.name = name.trim();
    if (serializedAddress !== undefined) updateData.address = serializedAddress;

    if (email !== undefined) {
      const cleanEmail = email && typeof email === 'string' && email.trim() !== '' ? email.trim().toLowerCase() : null;
      if (cleanEmail) {
        const existingCustomer = await prisma.customer.findFirst({
          where: {
            email: { equals: cleanEmail, mode: 'insensitive' },
            NOT: { id: userId },
          },
        });
        if (existingCustomer) {
          throw new Error('Email is already registered by another customer account');
        }
        const existingUser = await prisma.user.findFirst({
          where: {
            email: { equals: cleanEmail, mode: 'insensitive' },
          },
        });
        if (existingUser) {
          throw new Error('Email is already registered by another account');
        }
      }
      updateData.email = cleanEmail;
    }

    const updatedCustomer = await prisma.customer.update({
      where: { id: userId },
      data: updateData,
      select: { id: true, name: true, phone: true, email: true, address: true, status: true },
    });

    const customerObj = {
      ...updatedCustomer,
      type: 'customer',
      role: 'customer',
    };

    return {
      user: customerObj,
      customer: customerObj,
    };
  }

  const cleanEmail = email !== undefined ? String(email).trim().toLowerCase() : undefined;

  if (cleanEmail && cleanEmail !== String(currentUser.email || '').toLowerCase()) {
    const existing = await prisma.user.findFirst({
      where: {
        email: { equals: cleanEmail, mode: 'insensitive' },
        NOT: { id: userId },
      },
    });
    if (existing) {
      throw new Error('Email is already registered by another account');
    }
  }

  const updateData = {};
  if (name !== undefined && String(name).trim() !== '') updateData.name = String(name).trim();
  if (cleanEmail !== undefined && cleanEmail !== '') updateData.email = cleanEmail;
  if (phone !== undefined) {
    updateData.phone = phone && String(phone).trim() !== '' ? String(phone).trim() : null;
  }
  if (password !== undefined && String(password).trim() !== '') {
    if (String(password).length < 6) {
      throw new Error('Password must be at least 6 characters');
    }
    updateData.password = await bcrypt.hash(password, 10);
  }
  if (profilePicture !== undefined) updateData.profilePicture = profilePicture;

  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: updateData,
    select: { id: true, name: true, email: true, phone: true, role: true, profilePicture: true },
  });

  const normalizedRole =
    String(updatedUser.role || '').toLowerCase() === 'staff' ? 'staff' : 'owner';
  const userPayload = { ...updatedUser, role: normalizedRole };

  const token = generateToken({
    id: updatedUser.id,
    email: updatedUser.email,
    role: normalizedRole,
    type: 'user',
  });

  return { token, user: userPayload };
};

export const checkCustomerExistsService = async ({ phone, email }) => {
  if (phone) {
    const existingPhone = await prisma.customer.findUnique({ where: { phone } });
    if (existingPhone) return { exists: true, field: 'phone' };
  }
  if (email) {
    const existingEmail = await prisma.customer.findUnique({ where: { email } });
    if (existingEmail) return { exists: true, field: 'email' };
  }
  return { exists: false };
};

