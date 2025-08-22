export const getPrice = async (domesticToken: string) => {
  const url = "https://exchange-rates.gluex.xyz/";
  const options = {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: `[{
    "domestic_blockchain":"hyperevm",
    "domestic_token":"${domesticToken}",
    "foreign_blockchain":"hyperevm",
    "foreign_token":"0xb8ce59fc3717ada4c02eadf9682a9e934f625ebb"}]`,
  };

  try {
    const response = await fetch(url, options);
    const data: any = await response.json();
    console.log(Number(data[0].price) * 1e12);
    return Number(data[0].price) * 1e12;
  } catch (error) {
    console.error(error);
    return 0;
  }
};
