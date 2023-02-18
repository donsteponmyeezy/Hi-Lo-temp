import type { NextApiRequest, NextApiResponse } from 'next'
import UserModel from "../models/UserModel";
import SessionModel from "../models/SessionModel";
import Joi from "joi";
import * as sol from "@solana/web3.js";
import { v4 as uuidv4 } from "uuid";
import base58 from "bs58";
import { Keypair } from "@solana/web3.js";
import { setCookie } from 'cookies-next';

export const authorizeUser = async function (req: NextApiRequest, res: NextApiResponse) {
  const { body } = req;

  // Validate form
  const UserSchema = Joi.object().keys({
    wallet: Joi.string().required(),
    signature: Joi.array().required(),
    message: Joi.string().required(),
    nonce: Joi.string().required(),
  });
  const inputValidation = UserSchema.validate(body);
  if (!!inputValidation.error)
    return res
      .status(400)
      .json({ error: inputValidation.error.details[0].message });

  // Create uuid
  const sessionId = uuidv4();

  // See if user already exists
  let foundUser;
  try {
    foundUser = await UserModel.findOne({ wallet: body.wallet }).exec();
  } catch (e) {
    console.log(e);
    return res.status(500).json({error: "db error"});
  }

  if (!!foundUser) {
    try {
      await new SessionModel({
        session_id: sessionId,
        user: foundUser._id,
      }).save();
    } catch (e) {
      console.log(e);
      return res.status(500).json({error: "db error"});
    }
    setCookie("session", sessionId, {
      req, res,
      secure: true,
      httpOnly: true,
      sameSite: "none",
      expires: new Date(Date.now() + 60 * 60 * 24 * 7 * 1000), // 7 days
    });

    return res.status(200).json({success: "authorized!"});
  }

  // Create user
  const vaultKeypair = sol.Keypair.generate();
  const user = new UserModel({
    wallet: body.wallet,
    vault_secretkey: base58.encode(vaultKeypair.secretKey),
  });

  try {
    await user.save();
    let sesh = new SessionModel({
      session_id: sessionId,
      user: user._id,
    }).save();
  } catch (e) {
    console.log(e);
    return res.status(500).json({error: "db error"});
  }
  setCookie("session", sessionId, {
    req, res,
    secure: true,
    httpOnly: true,
    sameSite: "none",
    expires: new Date(Date.now() + 60 * 60 * 24 * 7 * 1000), // 7 days
  });

  return res.status(200).json({success: "authorized!"});
};

export const getCredit = async function (req: NextApiRequest, res: NextApiResponse) {
  const { body } = req;

  // Validate form
  const UserSchema = Joi.object().keys({
    wallet: Joi.string().required(),
  });
  const inputValidation = UserSchema.validate(body);
  if (!!inputValidation.error)
    return res
      .status(400)
      .json({ error: inputValidation.error.details[0].message });
  // Find user
  let foundUser;
  try {
    foundUser = await UserModel.findOne({
      wallet: body.wallet,
    }).exec();
  } catch (e) {
    console.log(e);
    return res.status(500);
  }
  if(foundUser){
    return res.status(200).json({ credit: foundUser.credit, creditBonk: foundUser.creditBonk });
  }
  return res.status(400).json({ error: "Invalid user" });
};

export const getDepositAddress = async function (req: NextApiRequest, res: NextApiResponse) {
  const { body } = req;

  // Validate form
  const UserSchema = Joi.object().keys({
    wallet: Joi.string().required(),
  });
  const inputValidation = UserSchema.validate(body);
  if (!!inputValidation.error)
    return res
      .status(400)
      .json({ error: inputValidation.error.details[0].message });
  // Find user
  let foundUser;
  try {
    foundUser = await UserModel.findOne({
      wallet: body.wallet,
    }).exec();
  } catch (e) {
    console.log(e);
    return res.status(500);
  }
  if(foundUser){
    const vaultSecretkey = foundUser.vault_secretkey;
    const vaultKeypair = Keypair.fromSecretKey(base58.decode(vaultSecretkey));
    return res.status(200).json({ address: vaultKeypair.publicKey.toString() });
  }
  return res.status(400).json({ error: "Invalid user" });
};
