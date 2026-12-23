namespace MovieAPI.Models
{
    public class MovieSaveModel
    {

        public int MovieID { get; set; }
        public string MovieName { get; set; } = string.Empty;
        public string Description {  get; set; } = string.Empty;
        public string PhotoPath { get; set; } =string.Empty;
        public decimal MovieIMDBPoint { get; set; }
    }
}
