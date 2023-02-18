import type { NextApiRequest, NextApiResponse } from 'next'
import Joi from "joi";
import NonceModel from "../models/NonceModel";
import crypto from "crypto";

export const createNonce = async function (req: NextApiRequest, res: NextApiResponse) {
  const { body } = req;

  // Validate form
  const NonceSchema = Joi.object().keys({
    wallet: Joi.string().required(),
  });
  const inputValidation = NonceSchema.validate(body);
  if (!!inputValidation.error)
    return res.status(400).json(inputValidation.error);

  // If nonce is there, remove it
  try {
    await NonceModel.deleteOne({ wallet: body.wallet }).exec();
  } catch (e) {
    console.log(e);
    return res.status(500);
  }

  const nonce = crypto.randomBytes(8).toString("hex");

  const nonceObject = new NonceModel({
    wallet: body.wallet,
    nonce,
  });

  try {
    await nonceObject.save();
  } catch (e) {
    console.log(e);
    res.status(500);
  }

  return res.status(200).json({ nonce });
};
