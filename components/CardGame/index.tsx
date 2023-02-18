import React, { useState, useEffect } from "react";
import cardDown from "/public/imgs/cardDown.png";
import Image from 'next/image'
import { useWallet } from '@solana/wallet-adapter-react'
import { toast } from "react-hot-toast";
import { play } from "@/functions/api-queries";
import winImage from '/public/imgs/win.png'
import loseImage from '/public/imgs/lose.jpg'

const ShuffleDeckUrl =
  "https://www.deckofcardsapi.com/api/deck/new/shuffle/?deck_count=1";
const makeDrawCardUrl = (deckId: any) =>
  `https://www.deckofcardsapi.com/api/deck/${deckId}/draw/?count=1`;


const CardGame = ({ creditUpdated, setCreditUpdated }: any) => {

  const [rendered, setRendered] = useState(false);
  const [deckId, setDeckId] = useState();
  const [cards, setCards] = useState<any[]>([]);
  const [userAnswered, setUserAnswered] = useState(false);
  const [userWon, setUserWon] = useState(false);
  const [userScore, setUserScore] = useState(0);
  const [betAmount, setBetAmount] = useState(0.1);
  const [gameStarted, setGameStarted] = useState(false);
  const [sameSuit, setSameSuit] = useState(false);
  const [sameColor, setSameColor] = useState(false);
  const [guess, setGuess] = useState(null);
  const [timeLeft, setTimeLeft] = useState(null);
  const [showPopup, setShowPopup] = useState(false);
  const [disableHi, setDisableHi] = useState(false);
  const [disableLo, setDisableLo] = useState(false);

  const { publicKey } = useWallet();

  const updateCredit = () => {
    creditUpdated = !creditUpdated
    setCreditUpdated(creditUpdated)
  }

  useEffect(() => {
    setRendered(true);
  }, [])

  useEffect(() => {
    updateCredit()
  }, [rendered])

  useEffect(() => {
    const fetchAndShuffleDeck = async () => {
      const response = await fetch(ShuffleDeckUrl);
      const data = await response.json();
      setDeckId(data.deck_id);
    };
    fetchAndShuffleDeck();
  }, []);

  useEffect(() => {
    if (timeLeft === 0) {
      console.log("TIME LEFT IS 0");
      setTimeLeft(null);
      if (publicKey) {
        const [cardOne] = cards;
        
        // setShowPopup(true);
        
        const nonce = sessionStorage.getItem("nonce") as string;
        const isBonk = betAmount >= 100;
        const msgData = { hilo: true, wallet: publicKey.toString(), amount: betAmount, nonce, cardOne, guess, sameSuit, sameColor, isBonk }
        play(msgData).then((result) => {
          if (result.success) {
            const { cardTwo, score, correct } = result;
            cards[1] = cardTwo;
            setCards(cards);
            setUserAnswered(true);
            correct ? userCorrect() : userIncorrect();
            setUserScore(score)

            updateCredit()

            setShowPopup(true);
          } else if (result.error) {
            toast.error(result.error)
          } else {
            toast.error("unknown error occured!")
          }
        })

        // setTimerStarted(false);
      }
      else {
        toast.error("connect your wallet first!");
      }
    }

    // exit early when we reach 0
    if (!timeLeft) return;

    // save intervalId to clear the interval when the
    // component re-renders
    const intervalId = setInterval(() => {

      setTimeLeft(timeLeft - 1);
    }, 1000);

    // clear interval on re-render to avoid memory leaks
    return () => clearInterval(intervalId);
    // add timeLeft as a dependency to re-rerun the effect
    // when we update it
  }, [timeLeft]);

  const handleDrawTwoCards = async () => {
    if (!deckId) return alert("deck id required");
    const response = await fetch(makeDrawCardUrl(deckId));
    const data = await response.json();
    setShowPopup(false);
    setUserAnswered(false);
    setGameStarted(true);
    setGuess(null);
    setSameSuit(false);
    setSameColor(false);
    while (cards.length > 0) {
      cards.pop()
    }
    cards.push(data.cards[0])
    cards.push(data.cards[0])
    setCards(cards);

    console.log(cards);
    if(data.cards[0].value == 2) setDisableLo(true);
    if(data.cards[0].value == "ACE") setDisableHi(true);
  };

  const userCorrect = () => {
    setUserWon(true);
  };
  const userIncorrect = () => {
    setUserWon(false);
  };

  const handleGuess = (e: any) => {
    setGuess(e.target.id);
    if(e.target.id == 'same'){
      setSameSuit(false);
      setSameColor(false);
    }
  };

  const handleSameSuit = () => {
    if(!sameSuit) setSameColor(false);
    setSameSuit(!sameSuit);    
    if(guess == 'same') setSameSuit(false);
  };

  const handleSameColor = () => {
    if(!sameColor) setSameSuit(false);
    setSameColor(!sameColor);    
    if(guess == 'same') setSameSuit(false);
  }

  return (
    <div className="card-game">
      <div className="content">
        <div>
          {!gameStarted && (
            <>
              <p className="instructions-2">Click the button below to begin</p>
              <button onClick={handleDrawTwoCards} className="btn start-btn">
                Start
              </button>
            </>
          )}

          {cards.length > 0 && (
            <div className="main">
              <div className="bet-amount">
                <h2 className="header-info">Bet SOL</h2>
                <div className={betAmount === 0.1 ? "bet-selected" : "bet-select"} onClick={() => setBetAmount(0.1)}>0.1 SOL</div>
                <div className={betAmount === 0.2 ? "bet-selected" : "bet-select"} onClick={() => setBetAmount(0.2)}>0.2 SOL</div>
                <div className={betAmount === 0.3 ? "bet-selected" : "bet-select"} onClick={() => setBetAmount(0.3)}>0.3 SOL</div>
                <div className={betAmount === 0.4 ? "bet-selected" : "bet-select"} onClick={() => setBetAmount(0.4)}>0.4 SOL</div>
                <div className={betAmount === 0.5 ? "bet-selected" : "bet-select"} onClick={() => setBetAmount(0.5)}>0.5 SOL</div>
                <div className={betAmount === 1 ? "bet-selected" : "bet-select"} onClick={() => setBetAmount(1)}>1 SOL</div>
              </div>
              <div className="bet-amount">
              <h2 className="header-info">Bet BONK</h2>
                <div className={betAmount === 100 ? "bet-selected" : "bet-select"} onClick={() => setBetAmount(100)}>100 BONK</div>
                <div className={betAmount === 200 ? "bet-selected" : "bet-select"} onClick={() => setBetAmount(200)}>200 BONK</div>
                <div className={betAmount === 300 ? "bet-selected" : "bet-select"} onClick={() => setBetAmount(300)}>300 BONK</div>
                <div className={betAmount === 400 ? "bet-selected" : "bet-select"} onClick={() => setBetAmount(400)}>400 BONK</div>
                <div className={betAmount === 500 ? "bet-selected" : "bet-select"} onClick={() => setBetAmount(500)}>500 BONK</div>
                <div className={betAmount === 1000 ? "bet-selected" : "bet-select"} onClick={() => setBetAmount(1000)}>1k BONK</div>
              </div>
              <div className="choice">
                <h2 className="header-info">High/Low?</h2>
                <div className="h-l-btn choice-div">
                  <button className={guess == 'high' ? "btn" : "btn no-select"} id="high" onClick={handleGuess} disabled={disableHi}>
                    Guess Higher
                    <br></br>
                    <br></br>
                    x % chance to win y
                  </button>
                  <button className={guess == 'same' ? "btn same-btn" : "btn same-btn no-select"} id="same" onClick={handleGuess}>
                    Guess Same
                    <br></br>
                    <br></br>
                    x % chance to win y
                  </button>
                  <button className={guess == 'low' ? "btn" : "btn no-select"} id="low" onClick={handleGuess} disabled={disableLo}>
                    Guess Lower
                    <br></br>
                    <br></br>
                    x % chance to win y
                  </button>
                </div>
              </div>
              <div className="multiplier">
              <h2 className="header-info">Optional <br></br> Multiplier</h2>
                <div className={sameSuit ? "btn" : "btn no-select"} id="suit" onClick={handleSameSuit}>
                  Same Suit
                </div>
                <div className={sameColor ? "btn" : "btn no-select"} id="color" onClick={handleSameColor}>
                  Same Color
                </div>
              </div>
              <div className="card-container">
                <div>
                  <Image
                    width={160}
                    height={200}
                    alt={`${cards[0].value} of ${cards[0].suit}`}
                    src={cards[0].image}
                    className="card"
                  />
                </div>
                <button className="flip-btn" onClick={() => setTimeLeft(3)} disabled={!guess}>Flip</button>
                <div className="scene">
                  <div className={`flip-card ${userAnswered && "is-flipped"}`}>
                    <Image
                      width={160}
                      height={200}
                      alt="card facing down"
                      src={cardDown}
                      className="card card__face"
                    />
                    <Image
                      width={160}
                      height={200}
                      src={cards[1].image}
                      alt={`${cards[1].value} of ${cards[1].suit}`}
                      className="card card__face card__face--back"
                    />
                  </div>
                  {timeLeft && timeLeft > 0 && (
                    <div className="counter">{timeLeft}</div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      {showPopup && userWon && (
        <div className="popup-container">
          <div className="popup-body">
            <div className="image-container">
              <Image
                height={200}
                alt="win"
                src={winImage}
              />
            </div>
            <div className="congratulation">Congratulations!</div>
            <div className="popup-text">You guessed correctly. Good job!</div>
            <div className="popup-text">Your score is: {userScore.toFixed(3)}</div>
            <div className="popup-button-container">
              <button onClick={handleDrawTwoCards} className="btn">Play again</button>
            </div>
          </div>
        </div>
      )}
      {showPopup && !userWon && (
        <div className="popup-container">
          <div className="popup-body">
            <div className="image-container">
              <Image
                height={200}
                alt="win"
                src={loseImage}
              />
            </div>
            <div className="popup-text">Sorry, you guessed incorrectly.</div>
            <div className="popup-text">Your score is: {userScore.toFixed(3)}</div>
            <div className="popup-button-container">
              <button onClick={handleDrawTwoCards} className="btn">Play again</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CardGame;
