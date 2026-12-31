using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Core.DTOs
{
    public class UserLikedMovieListDTO
    {
        public int MovieID { get; set; }
        public string MovieName { get; set; } = string.Empty;
        public string PhotoPath { get; set; } = string.Empty;
        public bool IsSeries { get; set; }
        public double MovieIMDBPoint { get; set; }
    }
}
